import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { parseStepTarget, StepCheck, Term } from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { AppEvents } from '../common/events.service';
import {
  DomainEvent,
  type DomainEventName,
  type DomainEventPayloadMap,
  type GradesCompletenessChangedPayload,
  type ScreenMutatedPayload,
} from '../common/events.types';
import { StepCheckRegistry } from '../common/step-check-registry';
import { UnitOfWork } from '../db/unit-of-work';
import { TasksRepository, type SnapshotRow } from './tasks.repository';
import { TasksService } from './tasks.service';

/**
 * Reacts to committed domain events to update IN_PROGRESS task steps in real time,
 * roll back AUTO `grades.complete` steps when marks become incomplete, and suggest
 * completion for matching SCREEN_LINK steps on screen mutations.
 */
@Injectable()
export class StepAutomationListener implements OnModuleInit {
  private readonly logger = new Logger(StepAutomationListener.name);

  constructor(
    private readonly events: AppEvents,
    private readonly stepChecks: StepCheckRegistry,
    private readonly tasksRepo: TasksRepository,
    private readonly tasksService: TasksService,
    private readonly uow: UnitOfWork,
  ) {}

  onModuleInit(): void {
    this.registerHandler(DomainEvent.GRADES_COMPLETENESS_CHANGED, (p) =>
      this.onGradesCompletenessChanged(p),
    );
    this.registerHandler(DomainEvent.STUDENTS_IMPORTED, (p) =>
      this.evaluatePendingTasks(p.adviserId, p.schoolYearId),
    );
    this.registerHandler(DomainEvent.ANALYSIS_SAVED, (p) =>
      this.evaluatePendingTasks(p.adviserId, p.schoolYearId),
    );
    this.registerHandler(DomainEvent.INTERVIEW_DONE, (p) =>
      this.evaluatePendingTasks(p.adviserId, p.schoolYearId),
    );
    this.registerHandler(DomainEvent.GROUP_CREATED, (p) =>
      this.evaluatePendingTasks(p.adviserId, p.schoolYearId),
    );
    this.registerHandler(DomainEvent.SCREEN_MUTATED, (p) => this.onScreenMutated(p));
  }

  private registerHandler<K extends DomainEventName>(
    event: K,
    handler: (payload: DomainEventPayloadMap[K]) => Promise<void>,
  ): void {
    this.events.onDomain(event, async (payload) => {
      try {
        await handler(payload);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.error(
          `Step automation failed for event=${event} adviserId=${payload.adviserId} schoolYearId=${payload.schoolYearId}: ${message}`,
        );
      }
    });
  }

  private async onGradesCompletenessChanged(
    payload: GradesCompletenessChangedPayload,
  ): Promise<void> {
    const scope: OwnerScope = {
      adviserId: payload.adviserId,
      yearId: payload.schoolYearId,
      readOnly: false,
    };

    const autoCheckSteps = await this.tasksRepo.listInProgressAutoCheckSteps(
      this.tasksRepo.executor,
      payload.adviserId,
      payload.schoolYearId,
    );

    const checkCache = new Map<string, boolean>();
    const toClearIds: number[] = [];
    for (const step of autoCheckSteps) {
      const parsed = parseStepTarget('CHECK', step.target);
      if (!parsed || parsed.kind !== 'CHECK' || parsed.check !== StepCheck.GRADES_COMPLETE) {
        continue;
      }
      if ((parsed.term ?? Term.T1) !== payload.term) continue;
      const cacheKey = step.target ?? '';
      let passed = checkCache.get(cacheKey);
      if (passed === undefined) {
        const result = await this.stepChecks.evaluate(scope, step);
        passed = result.passed;
        checkCache.set(cacheKey, passed);
      }
      if (!passed) {
        toClearIds.push(step.id);
      }
    }

    if (toClearIds.length > 0) {
      await this.uow.execute(async (tx) => {
        await this.tasksRepo.clearAutoStepsDone(tx, toClearIds);
      });
      for (const stepId of toClearIds) {
        await this.events.emitAsync('task.step.undone', { stepId });
      }
    }

    await this.evaluatePendingTasks(payload.adviserId, payload.schoolYearId);
  }

  private async evaluatePendingTasks(adviserId: number, schoolYearId: number): Promise<void> {
    const scope: OwnerScope = { adviserId, yearId: schoolYearId, readOnly: false };
    const taskIds = await this.tasksRepo.listInProgressWithPendingSteps(
      this.tasksRepo.executor,
      adviserId,
      schoolYearId,
    );
    for (const taskId of taskIds) {
      await this.tasksService.evaluateAutoSteps(scope, taskId);
    }
  }

  private async onScreenMutated(payload: ScreenMutatedPayload): Promise<void> {
    const taskIds = await this.tasksRepo.listInProgressWithPendingSteps(
      this.tasksRepo.executor,
      payload.adviserId,
      payload.schoolYearId,
    );
    if (taskIds.length === 0) return;

    const allSnaps = await this.tasksRepo.listSnapshotsByProgramItems(
      this.tasksRepo.executor,
      taskIds,
    );
    const snapsByTask = new Map<number, SnapshotRow[]>();
    for (const snap of allSnaps) {
      const list = snapsByTask.get(snap.programItemId);
      if (list) {
        list.push(snap);
      } else {
        snapsByTask.set(snap.programItemId, [snap]);
      }
    }

    const stepIdsToSuggest: number[] = [];
    for (const snaps of snapsByTask.values()) {
      const donePositions = new Set(snaps.filter((s) => s.doneOn !== null).map((s) => s.position));
      for (const step of snaps) {
        if (step.doneOn !== null || step.suggestedDone || step.kind !== 'SCREEN_LINK') continue;
        if (!step.dependsOnPositions.every((p) => donePositions.has(p))) continue;
        const parsed = parseStepTarget('SCREEN_LINK', step.target);
        if (parsed?.kind === 'SCREEN_LINK' && parsed.route === payload.route) {
          stepIdsToSuggest.push(step.id);
        }
      }
    }

    if (stepIdsToSuggest.length > 0) {
      await this.uow.execute(async (tx) => {
        await this.tasksRepo.markStepSuggestedDone(tx, stepIdsToSuggest);
      });
    }
  }
}
