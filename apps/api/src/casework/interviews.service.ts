import { Injectable } from '@nestjs/common';
import {
  AppError,
  type DiagnosisSnapshot,
  EMPTY_SELECTED_RESOURCE_IDS,
  ErrorCode,
  type InterviewConductInput,
  type InterviewCreateInput,
  type InterviewEndInput,
  type InterviewExport,
  type InterviewSubmitInput,
  type InterviewUpdateInput,
  type InterviewView,
  isParentInterview,
  type SelectSupportsInput,
  type SelectSupportsView,
  todayInAlgiers,
} from '@oriachad/shared';
import { assertGroupOwned, assertStudentsOwned } from '../access/owned-ids';
import type { OwnerScope } from '../access/scope';
import { AuditService } from '../common/audit.service';
import { AppEvents } from '../common/events.service';
import { DomainEvent } from '../common/events.types';
import { UnitOfWork } from '../db/unit-of-work';
import { AttendanceRepository } from './attendance.repository';
import { DiagnosesService } from './diagnoses.service';
import { type InterviewListFilters, InterviewsRepository } from './interviews.repository';

@Injectable()
export class InterviewsService {
  private adviserLocks = new Map<number, Promise<void>>();

  constructor(
    private readonly uow: UnitOfWork,
    private readonly interviewsRepo: InterviewsRepository,
    private readonly attendanceRepo: AttendanceRepository,
    private readonly diagnosesService: DiagnosesService,
    private readonly events: AppEvents,
    private readonly audit: AuditService,
  ) {}

  private async withAdviserLock<T>(adviserId: number, fn: () => Promise<T>): Promise<T> {
    const currentLock = this.adviserLocks.get(adviserId) ?? Promise.resolve();
    let release: () => void;
    const nextLock = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.adviserLocks.set(adviserId, nextLock);
    try {
      await currentLock;
      return await fn();
    } finally {
      release!();
      if (this.adviserLocks.get(adviserId) === nextLock) {
        this.adviserLocks.delete(adviserId);
      }
    }
  }

  async create(
    scope: OwnerScope,
    input: InterviewCreateInput,
    opts: { followUpId?: number } = {},
  ): Promise<InterviewView> {
    await assertStudentsOwned(this.interviewsRepo.executor, scope.adviserId, [
      input.studentId,
      ...(input.studentIds ?? []),
    ]);
    await assertGroupOwned(this.interviewsRepo.executor, scope.adviserId, input.groupId);

    const targetIds =
      input.diagnosisIds && input.diagnosisIds.length > 0
        ? input.diagnosisIds
        : input.diagnosisId
          ? [input.diagnosisId]
          : [];
    const diagnosisSnapshot =
      targetIds.length > 0 ? await this.diagnosesService.snapshotMultiple(targetIds) : null;

    const initialSelectedResourceIds =
      input.selectedResourceIds ??
      (diagnosisSnapshot
        ? resourceIdsFromSnapshot(diagnosisSnapshot)
        : EMPTY_SELECTED_RESOURCE_IDS);

    const view = await this.withAdviserLock(scope.adviserId, () =>
      this.uow.execute(async (tx) => {
        await this.interviewsRepo.lockAdviserSequence(tx, scope.adviserId);
        const nextNumber = await this.interviewsRepo.getNextNumber(tx, scope.adviserId, scope.yearId);
        const targetFollowUpId = input.followUpId ?? opts.followUpId ?? null;

        const inserted = await this.interviewsRepo.insert(tx, {
          adviserId: scope.adviserId,
          schoolYearId: scope.yearId,
          number: nextNumber,
          kind: input.kind ?? 'INDIVIDUAL',
          withParent: Boolean(input.withParent ?? isParentInterview({ notes: input.notes })),
          studentId: input.studentId ?? null,
          groupId: input.groupId ?? null,
          scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
          status: 'SCHEDULED',
          diagnosisSnapshot,
          selectedResourceIds: initialSelectedResourceIds,
          notes: input.notes ?? null,
          confidentialNotes: input.confidentialNotes ?? null,
          clientSubmissionId: input.clientSubmissionId ?? null,
          followUpId: targetFollowUpId,
        });

        if (targetFollowUpId && input.scheduledAt) {
          await this.interviewsRepo.touchFollowUpActivity(
            tx,
            scope,
            targetFollowUpId,
            todayInAlgiers(new Date(input.scheduledAt)),
          );
        }

        if (input.studentIds && input.studentIds.length > 0) {
          await this.attendanceRepo.createMany(tx, inserted.id, input.studentIds);
        }

        return (await this.interviewsRepo.findViewById(tx, scope, inserted.id))!;
      }),
    );

    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/casework/interviews',
    });

    return view;
  }

  async getById(scope: OwnerScope, id: number): Promise<InterviewView> {
    const view = await this.interviewsRepo.findViewById(this.interviewsRepo.executor, scope, id);
    if (!view) throw new AppError(ErrorCode.NOT_FOUND);
    return view;
  }

  async exportView(scope: OwnerScope, id: number): Promise<InterviewExport> {
    const full = await this.getById(scope, id);
    const { confidentialNotes: _omit, ...exportData } = full;
    return exportData;
  }

  async update(scope: OwnerScope, id: number, input: InterviewUpdateInput): Promise<InterviewView> {
    const existing = await this.interviewsRepo.findOwnedById(this.interviewsRepo.executor, scope, id);
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
    if (existing.status === 'DONE') {
      throw new AppError(ErrorCode.CONFLICT, {
        message: 'لا يمكن تعديل المقابلة بعد إنجازها. يرجى تحويلها إلى جارية أولاً.',
      });
    }

    if (input.studentId) {
      await assertStudentsOwned(this.interviewsRepo.executor, scope.adviserId, [input.studentId]);
    } else if (input.studentIds && input.studentIds.length > 0) {
      await assertStudentsOwned(this.interviewsRepo.executor, scope.adviserId, input.studentIds);
    }
    if (input.attendance && input.attendance.length > 0) {
      await assertStudentsOwned(
        this.interviewsRepo.executor,
        scope.adviserId,
        input.attendance.map((a) => a.studentId),
      );
    }

    let snapshot = existing.diagnosisSnapshot;
    const diagnosisChanged = input.diagnosisIds !== undefined || input.diagnosisId !== undefined;
    if (diagnosisChanged) {
      const targetIds =
        input.diagnosisIds !== undefined
          ? input.diagnosisIds
          : input.diagnosisId
            ? [input.diagnosisId]
            : [];
      snapshot = targetIds.length > 0 ? await this.diagnosesService.snapshotMultiple(targetIds) : null;
    }

    await this.uow.execute(async (tx) => {
      await this.interviewsRepo.update(tx, scope, id, {
        kind: input.kind !== undefined ? input.kind : existing.kind,
        withParent: input.withParent !== undefined ? input.withParent : existing.withParent,
        studentId: input.studentId !== undefined ? input.studentId : existing.studentId,
        groupId: input.groupId !== undefined ? input.groupId : existing.groupId,
        scheduledAt:
          input.scheduledAt !== undefined
            ? input.scheduledAt
              ? new Date(input.scheduledAt)
              : null
            : existing.scheduledAt,
        diagnosisSnapshot: snapshot,
        selectedResourceIds:
          input.selectedResourceIds !== undefined
            ? input.selectedResourceIds
            : diagnosisChanged && snapshot
              ? resourceIdsFromSnapshot(snapshot)
              : existing.selectedResourceIds,
        notes: input.notes !== undefined ? input.notes : existing.notes,
        confidentialNotes:
          input.confidentialNotes !== undefined ? input.confidentialNotes : existing.confidentialNotes,
        outcome: input.outcome !== undefined ? input.outcome : existing.outcome,
        nextStep: input.nextStep !== undefined ? input.nextStep : existing.nextStep,
        durationSeconds:
          input.durationSeconds !== undefined ? input.durationSeconds : existing.durationSeconds,
        activityLogs:
          input.activityLogs !== undefined ? input.activityLogs : existing.activityLogs,
        updatedAt: new Date(),
      });

      if (input.attendance !== undefined) {
        await this.attendanceRepo.recordConduct(tx, id, input.attendance);
      } else if (input.studentIds !== undefined) {
        await this.attendanceRepo.replace(tx, id, input.studentIds);
      }
    });

    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: existing.schoolYearId,
      route: '/casework/interviews',
    });

    return this.getById(scope, id);
  }

  async conduct(
    scope: OwnerScope,
    id: number,
    input: InterviewConductInput,
  ): Promise<InterviewView> {
    const existing = await this.interviewsRepo.findOwnedById(this.interviewsRepo.executor, scope, id);
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await assertStudentsOwned(
      this.interviewsRepo.executor,
      scope.adviserId,
      (input.attendance ?? []).map((a) => a.studentId),
    );
    const conductedAt = input.conductedAt ? new Date(input.conductedAt) : new Date();

    await this.uow.execute(async (tx) => {
      // A done interview is activity on its follow-up (2.24).
      if (existing.followUpId) {
        await this.interviewsRepo.touchFollowUpActivity(
          tx,
          scope,
          existing.followUpId,
          todayInAlgiers(conductedAt),
        );
      }

      await this.interviewsRepo.update(tx, scope, id, {
        status: 'DONE',
        conductedAt,
        tickedSupportKeys: input.tickedSupportKeys ?? [],
        selectedResourceIds: input.selectedResourceIds ?? EMPTY_SELECTED_RESOURCE_IDS,
        notes: input.notes !== undefined ? input.notes : existing.notes,
        confidentialNotes:
          input.confidentialNotes !== undefined ? input.confidentialNotes : existing.confidentialNotes,
        outcome: input.outcome,
        nextStep: input.nextStep !== undefined ? input.nextStep : existing.nextStep,
        durationSeconds:
          input.durationSeconds !== undefined ? input.durationSeconds : existing.durationSeconds,
        activityLogs:
          input.activityLogs !== undefined ? input.activityLogs : existing.activityLogs,
        updatedAt: new Date(),
      });

      if (input.attendance && input.attendance.length > 0) {
        await this.attendanceRepo.recordConduct(tx, id, input.attendance);
      }
    });

    await this.events.emitDomain(DomainEvent.INTERVIEW_DONE, {
      interviewId: id,
      adviserId: scope.adviserId,
      schoolYearId: existing.schoolYearId,
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: existing.schoolYearId,
      route: '/casework/interviews',
    });

    return this.getById(scope, id);
  }

  /**
   * create() keyed by `clientSubmissionId`: a repeat returns the first interview
   * (`created: false`); the unique index on (adviser, clientSubmissionId) settles races.
   */
  async createOnce(
    scope: OwnerScope,
    input: InterviewCreateInput & { clientSubmissionId: string },
  ): Promise<{ view: InterviewView; created: boolean }> {
    const previous = await this.interviewsRepo.findIdByClientSubmissionId(
      this.interviewsRepo.executor,
      scope,
      input.clientSubmissionId,
    );
    if (previous) return { view: await this.getById(scope, previous), created: false };
    try {
      return { view: await this.create(scope, input), created: true };
    } catch (err) {
      const again = await this.interviewsRepo.findIdByClientSubmissionId(
        this.interviewsRepo.executor,
        scope,
        input.clientSubmissionId,
      );
      if (again) return { view: await this.getById(scope, again), created: false };
      throw err;
    }
  }

  /**
   * Idempotent offline submit (2.23): a repeat of `clientSubmissionId` returns the
   * first interview unchanged (`created: false`); the unique index on
   * (adviser, clientSubmissionId) settles concurrent repeats.
   */
  async submit(
    scope: OwnerScope,
    input: InterviewSubmitInput,
  ): Promise<{ view: InterviewView; created: boolean }> {
    const previous = await this.interviewsRepo.findIdByClientSubmissionId(
      this.interviewsRepo.executor,
      scope,
      input.clientSubmissionId,
    );
    if (previous) {
      const view = await this.getById(scope, previous);
      // A first attempt that created the interview but stopped before conducting it: finish it now,
      // otherwise the client would treat the retry as done and the notes would be lost.
      if (view.status === 'SCHEDULED' || view.status === 'IN_PROGRESS') {
        const { clientSubmissionId: _c, interviewId: _i, studentId: _s, diagnosisId: _d, ...rest } =
          input;
        return { view: await this.conduct(scope, previous, rest), created: true };
      }
      return { view, created: false };
    }

    let id: number;
    try {
      if (input.interviewId) {
        const claimed = await this.interviewsRepo.claimClientSubmissionId(
          this.interviewsRepo.executor,
          scope,
          input.interviewId,
          input.clientSubmissionId,
        );
        if (!claimed) {
          const again = await this.interviewsRepo.findIdByClientSubmissionId(
            this.interviewsRepo.executor,
            scope,
            input.clientSubmissionId,
          );
          if (again) return { view: await this.getById(scope, again), created: false };
          throw new AppError(ErrorCode.NOT_FOUND);
        }
        id = claimed.id;
      } else {
        id = (
          await this.create(scope, {
            kind: 'INDIVIDUAL',
            studentId: input.studentId,
            diagnosisId: input.diagnosisId ?? null,
            clientSubmissionId: input.clientSubmissionId,
          })
        ).id;
      }
    } catch (err: unknown) {
      if (!isUniqueViolation(err)) throw err;
      const winner = await this.interviewsRepo.findIdByClientSubmissionId(
        this.interviewsRepo.executor,
        scope,
        input.clientSubmissionId,
      );
      if (!winner) throw err;
      return { view: await this.getById(scope, winner), created: false };
    }

    const { clientSubmissionId: _c, interviewId: _i, studentId: _s, diagnosisId: _d, ...conduct } =
      input;
    return { view: await this.conduct(scope, id, conduct), created: true };
  }

  async start(scope: OwnerScope, id: number): Promise<InterviewView> {
    const existing = await this.interviewsRepo.findOwnedById(this.interviewsRepo.executor, scope, id);
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
    if (existing.status !== 'SCHEDULED') {
      throw new AppError(ErrorCode.CONFLICT, { message: 'Interview is not in SCHEDULED status' });
    }

    await this.interviewsRepo.update(this.interviewsRepo.executor, scope, id, {
      status: 'IN_PROGRESS',
      conductedAt: new Date(),
      updatedAt: new Date(),
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: existing.schoolYearId,
      route: '/casework/interviews',
    });
    return this.getById(scope, id);
  }

  async reopen(scope: OwnerScope, id: number): Promise<InterviewView> {
    const existing = await this.interviewsRepo.findOwnedById(this.interviewsRepo.executor, scope, id);
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
    if (existing.status !== 'DONE') {
      throw new AppError(ErrorCode.CONFLICT, { message: 'Interview is not in DONE status' });
    }

    await this.uow.execute(async (tx) => {
      await this.interviewsRepo.update(tx, scope, id, {
        status: 'IN_PROGRESS',
        updatedAt: new Date(),
      });
      await this.audit.record(tx, {
        actorUserId: scope.adviserId,
        action: 'INTERVIEW_REOPENED',
        targetType: 'interview',
        targetId: String(id),
      });
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: existing.schoolYearId,
      route: '/casework/interviews',
    });
    return this.getById(scope, id);
  }

  async end(
    scope: OwnerScope,
    id: number,
    input: InterviewEndInput,
  ): Promise<{ current: InterviewView; next?: InterviewView }> {
    const existing = await this.interviewsRepo.findOwnedById(this.interviewsRepo.executor, scope, id);
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
    const wasInProgress = existing.status === 'IN_PROGRESS';
    const canCloneFromDone = existing.status === 'DONE' && input.openNewInterview;
    if (!wasInProgress && !canCloneFromDone) {
      throw new AppError(ErrorCode.CONFLICT, { message: 'Interview is not IN_PROGRESS' });
    }

    let next: InterviewView | undefined;
    await this.withAdviserLock(scope.adviserId, () =>
      this.uow.execute(async (tx) => {
        if (wasInProgress) {
          await this.interviewsRepo.update(tx, scope, id, {
            status: 'DONE',
            updatedAt: new Date(),
          });
        }

        if (input.openNewInterview) {
          await this.interviewsRepo.lockAdviserSequence(tx, scope.adviserId);
          const nextNumber = await this.interviewsRepo.getNextNumber(tx, scope.adviserId, scope.yearId);

          const inserted = await this.interviewsRepo.insert(tx, {
            adviserId: existing.adviserId,
            schoolYearId: existing.schoolYearId,
            number: nextNumber,
            kind: existing.kind,
            withParent: existing.withParent,
            studentId: existing.studentId,
            groupId: existing.groupId,
            status: 'SCHEDULED',
            diagnosisSnapshot: existing.diagnosisSnapshot,
            selectedResourceIds: existing.selectedResourceIds,
            followUpId: existing.followUpId,
            parentId: existing.id,
          });
          next = (await this.interviewsRepo.findViewById(tx, scope, inserted.id)) ?? undefined;
        }

        if (wasInProgress && existing.followUpId) {
          await this.interviewsRepo.touchFollowUpActivity(
            tx,
            scope,
            existing.followUpId,
            todayInAlgiers(),
          );
        }
      }),
    );

    if (wasInProgress) {
      await this.events.emitDomain(DomainEvent.INTERVIEW_DONE, {
        interviewId: id,
        adviserId: scope.adviserId,
        schoolYearId: existing.schoolYearId,
      });
      await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
        adviserId: scope.adviserId,
        schoolYearId: existing.schoolYearId,
        route: '/casework/interviews',
      });
    }

    const current = await this.getById(scope, id);
    return { current, next };
  }

  async selectSupports(
    scope: OwnerScope,
    interviewId: number,
    input: SelectSupportsInput,
  ): Promise<SelectSupportsView> {
    const interview = await this.interviewsRepo.findOwnedById(
      this.interviewsRepo.executor,
      scope,
      interviewId,
    );
    if (!interview) throw new AppError(ErrorCode.NOT_FOUND);

    const hasDiagnosis = await this.interviewsRepo.diagnosisExists(
      this.interviewsRepo.executor,
      input.diagnosisId,
    );
    if (!hasDiagnosis) throw new AppError(ErrorCode.NOT_FOUND);

    const newSelectedResourceIds = {
      supportStudentIds: input.supportStudentIds ?? [],
      supportCounselorIds: input.supportCounselorIds ?? [],
      requiredProcedureIds: input.requiredProcedureIds ?? [],
      directionShedIds: input.directionShedIds ?? [],
    };

    return this.uow.execute(async (tx) => {
      const saved = await this.interviewsRepo.upsertSelectSupports(tx, interviewId, input);
      const updatedSnapshot = interview.diagnosisSnapshot
        ? await this.interviewsRepo.enrichSnapshotWithSelectedResources(
            tx,
            interview.diagnosisSnapshot,
            input,
          )
        : null;

      await this.interviewsRepo.update(tx, scope, interviewId, {
        selectedResourceIds: newSelectedResourceIds,
        diagnosisSnapshot: updatedSnapshot,
        updatedAt: new Date(),
      });

      return saved;
    });
  }

  async getSelectSupports(
    scope: OwnerScope,
    interviewId: number,
    diagnosisId: number,
  ): Promise<SelectSupportsView> {
    const interview = await this.interviewsRepo.findOwnedById(
      this.interviewsRepo.executor,
      scope,
      interviewId,
    );
    if (!interview) throw new AppError(ErrorCode.NOT_FOUND);

    const saved = await this.interviewsRepo.findSelectSupports(
      this.interviewsRepo.executor,
      interviewId,
      diagnosisId,
    );
    if (!saved) throw new AppError(ErrorCode.NOT_FOUND);
    return saved;
  }

  async cancel(scope: OwnerScope, id: number): Promise<InterviewView> {
    const existing = await this.interviewsRepo.findOwnedById(this.interviewsRepo.executor, scope, id);
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.uow.execute(async (tx) => {
      await this.interviewsRepo.update(tx, scope, id, {
        status: 'CANCELLED',
        updatedAt: new Date(),
      });
      await this.audit.record(tx, {
        actorUserId: scope.adviserId,
        action: 'INTERVIEW_CANCELLED',
        targetType: 'interview',
        targetId: String(id),
      });
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: existing.schoolYearId,
      route: '/casework/interviews',
    });
    return this.getById(scope, id);
  }

  async list(
    scope: OwnerScope,
    filters?: InterviewListFilters,
  ): Promise<{ items: InterviewView[]; total: number } | InterviewView[]> {
    return this.interviewsRepo.listViews(this.interviewsRepo.executor, scope, filters);
  }

  /** Interviews scheduled or conducted on one Algeria day (Today home, 2.19). */
  async listOnDate(scope: OwnerScope, date: string): Promise<InterviewView[]> {
    return this.interviewsRepo.listViewsOnDate(this.interviewsRepo.executor, scope, date);
  }
}

function resourceIdsFromSnapshot(snapshot: DiagnosisSnapshot) {
  return {
    supportStudentIds: (snapshot.supportStudents ?? []).map((s) => s.id),
    supportCounselorIds: (snapshot.supportCounselors ?? []).map((c) => c.id),
    requiredProcedureIds: (snapshot.requiredProcedures ?? []).map((p) => p.id),
    directionShedIds: (snapshot.directionSheds ?? []).map((d) => d.id),
  };
}

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string }; message?: string } | null;
  return e?.code === '23505' || e?.cause?.code === '23505' || /unique/i.test(e?.message ?? '');
}
