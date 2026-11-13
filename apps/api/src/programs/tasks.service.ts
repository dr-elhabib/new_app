import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  nextAvailableSteps,
  type StepDoneInput,
  type TaskDoneInput,
  type TaskStepView,
  type TaskView,
  todayInAlgiers,
} from '@oriachad/shared';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import { AppEvents } from '../common/events.service';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { files, programItems, taskStepSnapshots, technicalCardSteps } from '../db/schema/index';
import { LockService } from '../grades/lock.service';
import { checkPasses } from './step-status';
import { YearProgramService } from './year-program.service';

type SnapshotRow = typeof taskStepSnapshots.$inferSelect;

@Injectable()
export class TasksService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly program: YearProgramService,
    private readonly lock: LockService,
    private readonly events: AppEvents,
  ) {}

  async get(scope: OwnerScope, id: number): Promise<TaskView> {
    const item = await this.program.findOwned(scope, id);
    if (item.status !== 'PLANNED' && !scope.readOnly) await this.tickChecks(scope, id);
    const [view] = await this.program.toViews([await this.program.findOwned(scope, id)]);
    const snaps = await this.snapshots(id);
    const done = new Set(snaps.filter((s) => s.doneOn).map((s) => s.position));
    const available = new Set(nextAvailableSteps(snaps, done));
    return {
      ...view!,
      feedback: item.feedback,
      steps: snaps.map(
        (s): TaskStepView => ({
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind,
          target: s.target,
          dependsOnPositions: s.dependsOnPositions,
          doneOn: s.doneOn,
          note: s.note,
          attachmentFileId: s.attachmentFileId,
          done: s.doneOn !== null,
          blocked: s.doneOn === null && !available.has(s.position),
        }),
      ),
    };
  }

  /** Freezes the card's steps into the task and moves it to IN_PROGRESS. */
  async start(scope: OwnerScope, id: number): Promise<TaskView> {
    const item = await this.program.findOwned(scope, id);
    if (item.status !== 'PLANNED' && item.status !== 'PAUSED') {
      throw new AppError(ErrorCode.CONFLICT);
    }
    await this.db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: taskStepSnapshots.id })
        .from(taskStepSnapshots)
        .where(eq(taskStepSnapshots.programItemId, id))
        .limit(1);
      if (existing.length === 0 && item.technicalCardId !== null) {
        const steps = await tx
          .select()
          .from(technicalCardSteps)
          .where(eq(technicalCardSteps.technicalCardId, item.technicalCardId));
        if (steps.length > 0) {
          await tx.insert(taskStepSnapshots).values(
            steps.map((s) => ({
              programItemId: id,
              position: s.position,
              titleAr: s.titleAr,
              kind: s.kind,
              target: s.target,
              dependsOnPositions: s.dependsOnPositions,
            })),
          );
        }
      }
      await tx
        .update(programItems)
        .set({
          status: 'IN_PROGRESS',
          startedAt: item.startedAt ?? new Date(),
          updatedAt: sql`now()`,
        })
        .where(eq(programItems.id, id));
    });
    return this.get(scope, id);
  }

  async stepDone(
    scope: OwnerScope,
    id: number,
    position: number,
    input: StepDoneInput,
  ): Promise<TaskView> {
    const item = await this.inProgress(scope, id);
    const snaps = await this.snapshots(item.id);
    const step = snaps.find((s) => s.position === position);
    if (!step) throw new AppError(ErrorCode.NOT_FOUND);
    // A check ticks itself; it is never marked by hand.
    if (step.kind === 'CHECK') throw new AppError(ErrorCode.STEP_BLOCKED);
    const done = new Set(snaps.filter((s) => s.doneOn).map((s) => s.position));
    if (!step.dependsOnPositions.every((p) => done.has(p))) {
      throw new AppError(ErrorCode.STEP_BLOCKED);
    }
    if (input.attachmentFileId) {
      const [file] = await this.db
        .select({ id: files.id })
        .from(files)
        .where(and(eq(files.id, input.attachmentFileId), eq(files.ownerUserId, scope.adviserId)));
      if (!file) throw new AppError(ErrorCode.NOT_FOUND);
    }
    await this.db
      .update(taskStepSnapshots)
      .set({
        doneOn: input.doneOn,
        note: input.note ?? null,
        attachmentFileId: input.attachmentFileId ?? null,
      })
      .where(eq(taskStepSnapshots.id, step.id));
    return this.get(scope, id);
  }

  async stepUndo(scope: OwnerScope, id: number, position: number): Promise<TaskView> {
    const item = await this.inProgress(scope, id);
    const [row] = await this.db
      .update(taskStepSnapshots)
      .set({ doneOn: null, note: null, attachmentFileId: null })
      .where(
        and(
          eq(taskStepSnapshots.programItemId, item.id),
          eq(taskStepSnapshots.position, position),
        ),
      )
      .returning();
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return this.get(scope, id);
  }

  async done(scope: OwnerScope, id: number, input: TaskDoneInput): Promise<TaskView> {
    const item = await this.inProgress(scope, id);
    await this.tickChecks(scope, id);
    const snaps = await this.snapshots(id);
    if (snaps.length === 0 && !input.feedback) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'feedback' });
    }
    if (snaps.some((s) => s.doneOn === null)) throw new AppError(ErrorCode.STEPS_PENDING);
    await this.db
      .update(programItems)
      .set({
        status: 'DONE',
        doneAt: new Date(`${input.doneOn}T12:00:00+01:00`),
        feedback: input.feedback ?? null,
        statusReason: null,
        updatedAt: sql`now()`,
      })
      .where(eq(programItems.id, item.id));
    await this.events.emitAsync('task.done', {
      programItemId: item.id,
      adviserId: item.adviserId,
      schoolYearId: item.schoolYearId,
    });
    return this.get(scope, id);
  }

  async reopen(scope: OwnerScope, id: number): Promise<TaskView> {
    const item = await this.program.findOwned(scope, id);
    if (item.status !== 'DONE') throw new AppError(ErrorCode.CONFLICT);
    await this.db
      .update(programItems)
      .set({ status: 'IN_PROGRESS', doneAt: null, updatedAt: sql`now()` })
      .where(eq(programItems.id, id));
    await this.events.emitAsync('task.reopened', {
      programItemId: item.id,
      adviserId: item.adviserId,
      schoolYearId: item.schoolYearId,
    });
    return this.get(scope, id);
  }

  private async inProgress(scope: OwnerScope, id: number) {
    const item = await this.program.findOwned(scope, id);
    if (item.status !== 'IN_PROGRESS') throw new AppError(ErrorCode.CONFLICT);
    return item;
  }

  private snapshots(itemId: number): Promise<SnapshotRow[]> {
    return this.db
      .select()
      .from(taskStepSnapshots)
      .where(eq(taskStepSnapshots.programItemId, itemId))
      .orderBy(taskStepSnapshots.position);
  }

  /** CHECK steps whose condition now holds are ticked with today's Algeria date. */
  private async tickChecks(scope: OwnerScope, itemId: number): Promise<void> {
    const pending = await this.db
      .select({ id: taskStepSnapshots.id, target: taskStepSnapshots.target })
      .from(taskStepSnapshots)
      .where(
        and(
          eq(taskStepSnapshots.programItemId, itemId),
          eq(taskStepSnapshots.kind, 'CHECK'),
          isNull(taskStepSnapshots.doneOn),
        ),
      );
    for (const step of pending) {
      if (await checkPasses(scope, step.target, { lock: this.lock })) {
        await this.db
          .update(taskStepSnapshots)
          .set({ doneOn: todayInAlgiers() })
          .where(eq(taskStepSnapshots.id, step.id));
      }
    }
  }
}
