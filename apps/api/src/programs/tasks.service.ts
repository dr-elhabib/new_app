import { Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  nextAvailableSteps,
  StepCompletionMode,
  type StepDoneInput,
  type TaskDoneInput,
  type TaskStepView,
  type TaskView,
  todayInAlgiers,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { AppEvents } from '../common/events.service';
import { StepCheckRegistry } from '../common/step-check-registry';
import { UnitOfWork } from '../db/unit-of-work';
import { TasksRepository } from './tasks.repository';
import { YearProgramService } from './year-program.service';

const AUTO_EVALUABLE_KINDS = new Set(['CHECK', 'OPEN_ANALYSIS', 'SCREEN_LINK']);

@Injectable()
export class TasksService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: TasksRepository,
    private readonly program: YearProgramService,
    private readonly stepChecks: StepCheckRegistry,
    private readonly events: AppEvents,
  ) {}

  async get(scope: OwnerScope, id: number): Promise<TaskView> {
    const item = await this.program.findOwned(scope, id);
    if (item.status !== 'PLANNED' && !scope.readOnly) {
      await this.evaluateAutoSteps(scope, id);
    }
    const [view] = await this.program.toViews([await this.program.findOwned(scope, id)]);
    const snaps = await this.repo.listSnapshots(this.repo.executor, id);
    if (snaps.length === 0 && item.technicalCardId !== null) {
      const cardSteps = await this.repo.listCardSteps(this.repo.executor, item.technicalCardId);
      const previewDone = new Map<number, { sourceRef: string }>();
      let changed = true;
      while (changed) {
        changed = false;
        for (const s of cardSteps) {
          if (previewDone.has(s.position)) continue;
          if (!s.dependsOnPositions.every((p) => previewDone.has(p))) continue;
          if (s.kind === 'CHECK' || s.kind === 'OPEN_ANALYSIS') {
            const res = await this.stepChecks.evaluate(scope, s);
            if (res.passed && res.sourceRef) {
              previewDone.set(s.position, { sourceRef: res.sourceRef });
              changed = true;
            }
          }
        }
      }
      const donePositions = new Set(previewDone.keys());
      const available = new Set(nextAvailableSteps(cardSteps, donePositions));
      const today = todayInAlgiers();
      return {
        ...view!,
        progress: { total: cardSteps.length, done: previewDone.size },
        feedback: item.feedback,
        steps: cardSteps.map(
          (s): TaskStepView => {
            const auto = previewDone.get(s.position);
            return {
              position: s.position,
              titleAr: s.titleAr,
              kind: s.kind,
              target: s.target,
              dependsOnPositions: s.dependsOnPositions,
              doneOn: auto ? today : null,
              note: null,
              attachmentFileId: null,
              done: Boolean(auto),
              blocked: !auto && !available.has(s.position),
              completionMode: auto ? StepCompletionMode.AUTO : StepCompletionMode.MANUAL,
              autoSourceRef: auto?.sourceRef ?? null,
              suggestedDone: false,
            };
          },
        ),
      };
    }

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
          completionMode: s.completionMode,
          autoSourceRef: s.autoSourceRef,
          suggestedDone: s.suggestedDone,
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
    await this.events.emitAsync('task.step.done', {
      stepId: step.id,
      adviserId: item.adviserId,
      schoolYearId: item.schoolYearId,
    });
    return this.get(scope, id);
  }

  async stepUndo(scope: OwnerScope, id: number, position: number): Promise<TaskView> {
    const item = await this.inProgress(scope, id);
    const row = await this.repo.undoStepDone(this.repo.executor, item.id, position);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    await this.events.emitAsync('task.step.undone', { stepId: row.id });
    return this.get(scope, id);
  }

  async trackDownload(scope: OwnerScope, id: number, position: number): Promise<TaskView> {
    const item = await this.inProgress(scope, id);
    const snaps = await this.repo.listSnapshots(this.repo.executor, item.id);
    const step = snaps.find((s) => s.position === position);
    if (!step) throw new AppError(ErrorCode.NOT_FOUND);
    if (step.kind !== 'DOWNLOAD') throw new AppError(ErrorCode.CONFLICT);
    const done = new Set(snaps.filter((s) => s.doneOn !== null).map((s) => s.position));
    if (!step.dependsOnPositions.every((p) => done.has(p))) {
      throw new AppError(ErrorCode.STEP_BLOCKED);
    }
    if (step.doneOn === null) {
      await this.repo.markStepAutoDone(
        this.repo.executor,
        step.id,
        todayInAlgiers(),
        step.target ?? 'DOWNLOAD',
      );
      await this.events.emitAsync('task.step.done', {
        stepId: step.id,
        adviserId: item.adviserId,
        schoolYearId: item.schoolYearId,
      });
    }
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
    await this.evaluateAutoSteps(scope, id);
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

  /** Fixed-point evaluation of unblocked auto-evaluable steps, persisted in a Unit of Work. */
  async evaluateAutoSteps(scope: OwnerScope, programItemId: number): Promise<void> {
    const snaps = await this.repo.listSnapshots(this.repo.executor, programItemId);
    if (!snaps.some((s) => s.doneOn === null && AUTO_EVALUABLE_KINDS.has(s.kind))) return;

    const donePositions = new Set(snaps.filter((s) => s.doneOn !== null).map((s) => s.position));
    const autoDone: Array<{ stepId: number; sourceRef: string }> = [];
    const suggestedIds: number[] = [];

    let changed = true;
    while (changed) {
      changed = false;
      for (const step of snaps) {
        if (donePositions.has(step.position)) continue;
        if (!step.dependsOnPositions.every((p) => donePositions.has(p))) continue;

        if (step.kind === 'CHECK' || step.kind === 'OPEN_ANALYSIS') {
          const result = await this.stepChecks.evaluate(scope, step);
          if (result.passed && result.sourceRef) {
            autoDone.push({ stepId: step.id, sourceRef: result.sourceRef });
            donePositions.add(step.position);
            changed = true;
          }
        } else if (step.kind === 'SCREEN_LINK' && !step.suggestedDone) {
          const result = await this.stepChecks.evaluate(scope, step);
          if (result.passed) {
            suggestedIds.push(step.id);
            step.suggestedDone = true;
          }
        }
      }
    }

    if (autoDone.length === 0 && suggestedIds.length === 0) return;

    await this.uow.execute(async (tx) => {
      const today = todayInAlgiers();
      for (const { stepId, sourceRef } of autoDone) {
        await this.repo.markStepAutoDone(tx, stepId, today, sourceRef);
      }
      if (suggestedIds.length > 0) {
        await this.repo.markStepSuggestedDone(tx, suggestedIds);
      }
    });

    for (const { stepId } of autoDone) {
      await this.events.emitAsync('task.step.done', {
        stepId,
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
      });
    }
  }
}
