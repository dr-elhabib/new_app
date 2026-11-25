import { Injectable } from '@nestjs/common';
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
import type { OwnerScope } from '../access/scope';
import { AppEvents } from '../common/events.service';
import { UnitOfWork } from '../db/unit-of-work';
import { LockService } from '../grades/lock.service';
import { checkPasses } from './step-status';
import { TasksRepository } from './tasks.repository';
import { YearProgramService } from './year-program.service';

@Injectable()
export class TasksService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: TasksRepository,
    private readonly program: YearProgramService,
    private readonly lock: LockService,
    private readonly events: AppEvents,
  ) {}

  async get(scope: OwnerScope, id: number): Promise<TaskView> {
    const item = await this.program.findOwned(scope, id);
    if (item.status !== 'PLANNED' && !scope.readOnly) await this.tickChecks(scope, id);
    const [view] = await this.program.toViews([await this.program.findOwned(scope, id)]);
    const snaps = await this.repo.listSnapshots(this.repo.executor, id);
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
    await this.uow.execute(async (tx) => {
      if (!(await this.repo.hasSnapshots(tx, id)) && item.technicalCardId !== null) {
        await this.repo.freezeStepsFromCard(tx, id, item.technicalCardId);
      }
      await this.repo.updateProgramItem(tx, id, {
        status: 'IN_PROGRESS',
        startedAt: item.startedAt ?? new Date(),
      });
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
    const snaps = await this.repo.listSnapshots(this.repo.executor, item.id);
    const step = snaps.find((s) => s.position === position);
    if (!step) throw new AppError(ErrorCode.NOT_FOUND);
    // A check ticks itself; it is never marked by hand.
    if (step.kind === 'CHECK') throw new AppError(ErrorCode.STEP_BLOCKED);
    const done = new Set(snaps.filter((s) => s.doneOn).map((s) => s.position));
    if (!step.dependsOnPositions.every((p) => done.has(p))) {
      throw new AppError(ErrorCode.STEP_BLOCKED);
    }
    if (input.attachmentFileId) {
      const exists = await this.repo.ownedFileExists(
        this.repo.executor,
        input.attachmentFileId,
        scope.adviserId,
      );
      if (!exists) throw new AppError(ErrorCode.NOT_FOUND);
    }
    await this.repo.markStepDone(this.repo.executor, step.id, {
      doneOn: input.doneOn,
      note: input.note ?? null,
      attachmentFileId: input.attachmentFileId ?? null,
    });
    return this.get(scope, id);
  }

  async stepUndo(scope: OwnerScope, id: number, position: number): Promise<TaskView> {
    const item = await this.inProgress(scope, id);
    const row = await this.repo.undoStepDone(this.repo.executor, item.id, position);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return this.get(scope, id);
  }

  async done(scope: OwnerScope, id: number, input: TaskDoneInput): Promise<TaskView> {
    const item = await this.inProgress(scope, id);
    if (item.technicalCardId !== null) {
      const { isPermanent, endsOn } = await this.repo.getCardPermanentAndYearEnd(
        this.repo.executor,
        item.technicalCardId,
        scope.yearId,
      );
      if (isPermanent && endsOn && todayInAlgiers() < endsOn) {
        throw new AppError(ErrorCode.CONFLICT, {
          message: 'لا يمكن إنهاء المهمة الدائمة قبل انتهاء الموسم الدراسي.',
        });
      }
    }
    await this.tickChecks(scope, id);
    const snaps = await this.repo.listSnapshots(this.repo.executor, id);
    if (snaps.length === 0 && !input.feedback) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'feedback' });
    }
    if (snaps.some((s) => s.doneOn === null)) throw new AppError(ErrorCode.STEPS_PENDING);
    await this.repo.updateProgramItem(this.repo.executor, item.id, {
      status: 'DONE',
      doneAt: new Date(`${input.doneOn}T12:00:00+01:00`),
      feedback: input.feedback ?? null,
      statusReason: null,
    });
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
    await this.repo.updateProgramItem(this.repo.executor, id, {
      status: 'IN_PROGRESS',
      doneAt: null,
    });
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

  /** CHECK steps whose condition now holds are ticked with today's Algeria date. */
  private async tickChecks(scope: OwnerScope, itemId: number): Promise<void> {
    const pending = await this.repo.listPendingCheckSteps(this.repo.executor, itemId);
    for (const step of pending) {
      if (await checkPasses(scope, step.target, { lock: this.lock })) {
        await this.repo.markStepDone(this.repo.executor, step.id, {
          doneOn: todayInAlgiers(),
          note: null,
          attachmentFileId: null,
        });
      }
    }
  }
}
