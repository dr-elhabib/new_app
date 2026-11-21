import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  EMPTY_SELECTED_RESOURCE_IDS,
  ErrorCode,
  formatInterviewNumber,
  type InterviewConductInput,
  type InterviewCreateInput,
  type InterviewEndInput,
  type InterviewExport,
  type InterviewStatus,
  type InterviewSubmitInput,
  type InterviewUpdateInput,
  type InterviewView,
  type SelectSupportsInput,
  type SelectSupportsView,
  todayInAlgiers,
} from '@oriachad/shared';
import { and, asc, desc, eq, gte, ilike, isNull, lt, lte, ne, or, sql } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import { AppEvents } from '../common/events.service';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  diagnoses,
  followUps,
  interviewAttendance,
  interviewSelectSupports,
  interviews,
  schoolYears,
  students,
  users,
} from '../db/schema/index';
import { DiagnosesService } from './diagnoses.service';
import { assertGroupOwned, assertStudentsOwned } from '../access/owned-ids';

@Injectable()
export class InterviewsService {
  private adviserLocks = new Map<number, Promise<void>>();

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly diagnosesService: DiagnosesService,
    private readonly events: AppEvents,
  ) {}

  private async withAdviserLock<T>(
    adviserId: number,
    fn: () => Promise<T>,
  ): Promise<T> {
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
    await assertStudentsOwned(this.db, scope.adviserId, [input.studentId, ...(input.studentIds ?? [])]);
    await assertGroupOwned(this.db, scope.adviserId, input.groupId);
    let diagnosisSnapshot = null;
    if (input.diagnosisId) {
      diagnosisSnapshot = await this.diagnosesService.snapshot(
        input.diagnosisId,
      );
    }

    return this.withAdviserLock(scope.adviserId, async () => {
      return await this.db.transaction(async (tx) => {
        // Serialise concurrent interview creations for this adviser
        await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.id, scope.adviserId))
          .for('update');

        const [maxRow] = await tx
          .select({ maxNumber: sql<number>`coalesce(max(${interviews.number}), 0)` })
          .from(interviews)
          .where(
            and(
              eq(interviews.adviserId, scope.adviserId),
              eq(interviews.schoolYearId, scope.yearId),
            ),
          );
        const nextNumber = Number(maxRow?.maxNumber ?? 0) + 1;

        const targetFollowUpId = input.followUpId ?? opts.followUpId ?? null;

        const [inserted] = await tx
          .insert(interviews)
          .values({
            adviserId: scope.adviserId,
            schoolYearId: scope.yearId,
            number: nextNumber,
            kind: input.kind ?? 'INDIVIDUAL',
            studentId: input.studentId ?? null,
            groupId: input.groupId ?? null,
            scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
            status: 'SCHEDULED',
            diagnosisSnapshot,
            notes: input.notes ?? null,
            confidentialNotes: input.confidentialNotes ?? null,
            clientSubmissionId: input.clientSubmissionId ?? null,
            followUpId: targetFollowUpId,
          })
          .returning();

        if (targetFollowUpId) {
          const day = todayInAlgiers();
          await tx
            .update(followUps)
            .set({
              lastActivityOn: sql`greatest(${followUps.lastActivityOn}, ${day}::date)`,
              updatedAt: new Date(),
            })
            .where(and(eq(followUps.id, targetFollowUpId), ownedBy(followUps, scope)));
        }

        if (input.studentIds && input.studentIds.length > 0) {
          await tx.insert(interviewAttendance).values(
            input.studentIds.map((sid) => ({
              interviewId: inserted!.id,
              studentId: sid,
              present: true,
            })),
          );
        }

        const [year] = await tx
          .select({ label: schoolYears.label })
          .from(schoolYears)
          .where(eq(schoolYears.id, scope.yearId));

        return this.toInterviewView(inserted!, year?.label ?? '', []);
      });
    });
  }

  async getById(scope: OwnerScope, id: number): Promise<InterviewView> {
    const [row] = await this.db
      .select()
      .from(interviews)
      .where(
        and(
          eq(interviews.id, id),
          eq(interviews.adviserId, scope.adviserId),
          isNull(interviews.archivedAt),
        ),
      );

    if (!row) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const attendanceRows = await this.db
      .select({
        studentId: interviewAttendance.studentId,
        present: interviewAttendance.present,
        fullName: students.fullName,
      })
      .from(interviewAttendance)
      .leftJoin(students, eq(interviewAttendance.studentId, students.id))
      .where(eq(interviewAttendance.interviewId, id));

    const [year] = await this.db
      .select({ label: schoolYears.label })
      .from(schoolYears)
      .where(eq(schoolYears.id, row.schoolYearId));

    let student = null;
    if (row.studentId) {
      const [st] = await this.db
        .select({
          id: students.id,
          fullName: students.fullName,
          normalizedName: students.normalizedName,
        })
        .from(students)
        .where(eq(students.id, row.studentId));
      student = st ?? null;
    }

    return this.toInterviewView(
      row,
      year?.label ?? '',
      attendanceRows.map((a) => ({
        studentId: a.studentId,
        present: a.present,
        fullName: a.fullName ?? undefined,
      })),
      student,
    );
  }

  async exportView(scope: OwnerScope, id: number): Promise<InterviewExport> {
    const full = await this.getById(scope, id);
    const { confidentialNotes: _omit, ...exportData } = full;
    return exportData;
  }

  async update(
    scope: OwnerScope,
    id: number,
    input: InterviewUpdateInput,
  ): Promise<InterviewView> {
    const [existing] = await this.db
      .select()
      .from(interviews)
      .where(
        and(
          eq(interviews.id, id),
          ownedBy(interviews, scope),
          isNull(interviews.archivedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    let snapshot = existing.diagnosisSnapshot;
    if (input.diagnosisId !== undefined) {
      snapshot = input.diagnosisId
        ? await this.diagnosesService.snapshot(input.diagnosisId)
        : null;
    }

    await this.db
      .update(interviews)
      .set({
        scheduledAt:
          input.scheduledAt !== undefined
            ? input.scheduledAt
              ? new Date(input.scheduledAt)
              : null
            : existing.scheduledAt,
        diagnosisSnapshot: snapshot,
        notes: input.notes !== undefined ? input.notes : existing.notes,
        confidentialNotes:
          input.confidentialNotes !== undefined
            ? input.confidentialNotes
            : existing.confidentialNotes,
        outcome:
          input.outcome !== undefined ? input.outcome : existing.outcome,
        nextStep:
          input.nextStep !== undefined ? input.nextStep : existing.nextStep,
        updatedAt: new Date(),
      })
      .where(eq(interviews.id, id));

    return this.getById(scope, id);
  }

  async conduct(
    scope: OwnerScope,
    id: number,
    input: InterviewConductInput,
  ): Promise<InterviewView> {
    const [existing] = await this.db
      .select()
      .from(interviews)
      .where(
        and(
          eq(interviews.id, id),
          ownedBy(interviews, scope),
          isNull(interviews.archivedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    await assertStudentsOwned(this.db, scope.adviserId, (input.attendance ?? []).map((a) => a.studentId));
    const conductedAt = input.conductedAt ? new Date(input.conductedAt) : new Date();
    await this.db.transaction(async (tx) => {
      // A done interview is activity on its follow-up (2.24).
      if (existing.followUpId) {
        const day = todayInAlgiers(conductedAt);
        await tx
          .update(followUps)
          .set({ lastActivityOn: sql`greatest(${followUps.lastActivityOn}, ${day}::date)` })
          .where(eq(followUps.id, existing.followUpId));
      }
      await tx
        .update(interviews)
        .set({
          status: 'DONE',
          conductedAt,
          tickedSupportKeys: input.tickedSupportKeys ?? [],
          selectedResourceIds: input.selectedResourceIds ?? EMPTY_SELECTED_RESOURCE_IDS,
          notes: input.notes !== undefined ? input.notes : existing.notes,
          confidentialNotes:
            input.confidentialNotes !== undefined
              ? input.confidentialNotes
              : existing.confidentialNotes,
          outcome: input.outcome,
          nextStep:
            input.nextStep !== undefined ? input.nextStep : existing.nextStep,
          updatedAt: new Date(),
        })
        .where(eq(interviews.id, id));

      if (input.attendance && input.attendance.length > 0) {
        await tx
          .delete(interviewAttendance)
          .where(eq(interviewAttendance.interviewId, id));

        await tx.insert(interviewAttendance).values(
          input.attendance.map((a) => ({
            interviewId: id,
            studentId: a.studentId,
            present: a.present,
          })),
        );
      }
    });

    await this.events.emitAsync('interview.done', {
      interviewId: id,
      adviserId: scope.adviserId,
      schoolYearId: existing.schoolYearId,
    });

    return this.getById(scope, id);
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
    const previous = await this.bySubmission(scope, input.clientSubmissionId);
    if (previous) {
      const view = await this.getById(scope, previous);
      // A first attempt that created the interview but stopped before conducting it: finish it now,
      // otherwise the client would treat the retry as done and the notes would be lost.
      if (view.status === 'SCHEDULED' || view.status === 'IN_PROGRESS') {
        const { clientSubmissionId: _c, interviewId: _i, studentId: _s, diagnosisId: _d, ...rest } = input;
        return { view: await this.conduct(scope, previous, rest), created: true };
      }
      return { view, created: false };
    }

    let id: number;
    try {
      if (input.interviewId) {
        const [claimed] = await this.db
          .update(interviews)
          .set({ clientSubmissionId: input.clientSubmissionId })
          .where(
            and(
              eq(interviews.id, input.interviewId),
              eq(interviews.adviserId, scope.adviserId),
              isNull(interviews.clientSubmissionId),
            ),
          )
          .returning();
        if (!claimed) {
          const again = await this.bySubmission(scope, input.clientSubmissionId);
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
      const winner = await this.bySubmission(scope, input.clientSubmissionId);
      if (!winner) throw err;
      return { view: await this.getById(scope, winner), created: false };
    }

    const { clientSubmissionId: _c, interviewId: _i, studentId: _s, diagnosisId: _d, ...conduct } = input;
    return { view: await this.conduct(scope, id, conduct), created: true };
  }

  private async bySubmission(scope: OwnerScope, clientSubmissionId: string): Promise<number | null> {
    const [row] = await this.db
      .select({ id: interviews.id })
      .from(interviews)
      .where(
        and(
          eq(interviews.adviserId, scope.adviserId),
          eq(interviews.clientSubmissionId, clientSubmissionId),
        ),
      );
    return row?.id ?? null;
  }

  async start(scope: OwnerScope, id: number): Promise<InterviewView> {
    const [existing] = await this.db
      .select()
      .from(interviews)
      .where(
        and(
          eq(interviews.id, id),
          ownedBy(interviews, scope),
          isNull(interviews.archivedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    if (existing.status !== 'SCHEDULED') {
      throw new AppError(ErrorCode.CONFLICT, { message: 'Interview is not in SCHEDULED status' });
    }

    const conductedAt = new Date();
    await this.db
      .update(interviews)
      .set({
        status: 'IN_PROGRESS',
        conductedAt,
        updatedAt: new Date(),
      })
      .where(eq(interviews.id, id));

    return this.getById(scope, id);
  }

  async end(
    scope: OwnerScope,
    id: number,
    input: InterviewEndInput,
  ): Promise<{ current: InterviewView; next?: InterviewView }> {
    const [existing] = await this.db
      .select()
      .from(interviews)
      .where(
        and(
          eq(interviews.id, id),
          ownedBy(interviews, scope),
          isNull(interviews.archivedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    if (existing.status !== 'IN_PROGRESS') {
      throw new AppError(ErrorCode.CONFLICT, { message: 'Interview is not IN_PROGRESS' });
    }

    let next: InterviewView | undefined;

    await this.withAdviserLock(scope.adviserId, async () => {
      await this.db.transaction(async (tx) => {
        await tx
          .update(interviews)
          .set({
            status: 'DONE',
            updatedAt: new Date(),
          })
          .where(eq(interviews.id, id));

        if (input.openNewInterview) {
          await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.id, scope.adviserId))
            .for('update');

          const [maxRow] = await tx
            .select({ maxNumber: sql<number>`coalesce(max(${interviews.number}), 0)` })
            .from(interviews)
            .where(
              and(
                eq(interviews.adviserId, scope.adviserId),
                eq(interviews.schoolYearId, scope.yearId),
              ),
            );
          const nextNumber = Number(maxRow?.maxNumber ?? 0) + 1;

          const [inserted] = await tx
            .insert(interviews)
            .values({
              adviserId: existing.adviserId,
              schoolYearId: existing.schoolYearId,
              number: nextNumber,
              kind: existing.kind,
              studentId: existing.studentId,
              groupId: existing.groupId,
              status: 'SCHEDULED',
              diagnosisSnapshot: existing.diagnosisSnapshot,
              followUpId: existing.followUpId,
              parentId: existing.id,
            })
            .returning();

          const [year] = await tx
            .select({ label: schoolYears.label })
            .from(schoolYears)
            .where(eq(schoolYears.id, scope.yearId));

          next = this.toInterviewView(inserted!, year?.label ?? '', []);
        }

        if (existing.followUpId) {
          await tx
            .update(followUps)
            .set({
              lastActivityOn: todayInAlgiers(),
              updatedAt: new Date(),
            })
            .where(eq(followUps.id, existing.followUpId));
        }
      });
    });

    await this.events.emitAsync('interview.done', {
      interviewId: id,
      adviserId: scope.adviserId,
      schoolYearId: existing.schoolYearId,
    });

    const current = await this.getById(scope, id);
    return { current, next };
  }

  async selectSupports(
    scope: OwnerScope,
    interviewId: number,
    input: SelectSupportsInput,
  ): Promise<SelectSupportsView> {
    const [interview] = await this.db
      .select({ id: interviews.id })
      .from(interviews)
      .where(
        and(
          eq(interviews.id, interviewId),
          ownedBy(interviews, scope),
          isNull(interviews.archivedAt),
        ),
      );
    if (!interview) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const [diag] = await this.db
      .select({ id: diagnoses.id })
      .from(diagnoses)
      .where(eq(diagnoses.id, input.diagnosisId));
    if (!diag) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const [row] = await this.db
      .insert(interviewSelectSupports)
      .values({
        interviewId,
        diagnosisId: input.diagnosisId,
        supportStudentIds: input.supportStudentIds ?? [],
        supportCounselorIds: input.supportCounselorIds ?? [],
        requiredProcedureIds: input.requiredProcedureIds ?? [],
        directionShedIds: input.directionShedIds ?? [],
      })
      .onConflictDoUpdate({
        target: [interviewSelectSupports.interviewId, interviewSelectSupports.diagnosisId],
        set: {
          supportStudentIds: input.supportStudentIds ?? [],
          supportCounselorIds: input.supportCounselorIds ?? [],
          requiredProcedureIds: input.requiredProcedureIds ?? [],
          directionShedIds: input.directionShedIds ?? [],
          updatedAt: new Date(),
        },
      })
      .returning();

    return {
      diagnosisId: row!.diagnosisId,
      supportStudentIds: row!.supportStudentIds,
      supportCounselorIds: row!.supportCounselorIds,
      requiredProcedureIds: row!.requiredProcedureIds,
      directionShedIds: row!.directionShedIds,
    };
  }

  async getSelectSupports(
    scope: OwnerScope,
    interviewId: number,
    diagnosisId: number,
  ): Promise<SelectSupportsView> {
    const [interview] = await this.db
      .select({ id: interviews.id })
      .from(interviews)
      .where(
        and(
          eq(interviews.id, interviewId),
          ownedBy(interviews, scope),
          isNull(interviews.archivedAt),
        ),
      );
    if (!interview) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const [row] = await this.db
      .select()
      .from(interviewSelectSupports)
      .where(
        and(
          eq(interviewSelectSupports.interviewId, interviewId),
          eq(interviewSelectSupports.diagnosisId, diagnosisId),
        ),
      );

    if (!row) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    return {
      diagnosisId: row.diagnosisId,
      supportStudentIds: row.supportStudentIds,
      supportCounselorIds: row.supportCounselorIds,
      requiredProcedureIds: row.requiredProcedureIds,
      directionShedIds: row.directionShedIds,
    };
  }

  async cancel(scope: OwnerScope, id: number): Promise<InterviewView> {
    const [existing] = await this.db
      .select({ id: interviews.id })
      .from(interviews)
      .where(
        and(
          eq(interviews.id, id),
          ownedBy(interviews, scope),
          isNull(interviews.archivedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    await this.db
      .update(interviews)
      .set({ status: 'CANCELLED', updatedAt: new Date() })
      .where(eq(interviews.id, id));

    return this.getById(scope, id);
  }

  async list(
    scope: OwnerScope,
    filters?: {
      from?: string;
      to?: string;
      studentId?: number;
      status?: InterviewStatus;
      kind?: 'INDIVIDUAL' | 'GROUP';
      q?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ): Promise<{ items: InterviewView[]; total: number }> {
    const page = Math.max(1, Number(filters?.page || 1));
    const limit = Math.max(1, Math.min(100, Number(filters?.limit || 50)));
    const offset = (page - 1) * limit;

    const conditions = [
      eq(interviews.adviserId, scope.adviserId),
      eq(interviews.schoolYearId, scope.yearId),
      isNull(interviews.archivedAt),
    ];

    if (filters?.studentId) {
      conditions.push(eq(interviews.studentId, filters.studentId));
    }
    if (filters?.status) {
      conditions.push(eq(interviews.status, filters.status));
    }
    if (filters?.kind) {
      conditions.push(eq(interviews.kind, filters.kind));
    }
    if (filters?.from) {
      conditions.push(gte(interviews.createdAt, new Date(filters.from)));
    }
    if (filters?.to) {
      conditions.push(lte(interviews.createdAt, new Date(filters.to)));
    }
    if (filters?.q) {
      const q = filters.q.trim();
      conditions.push(
        or(
          ilike(students.fullName, `%${q}%`),
          sql`${interviews.number}::text = ${q}`,
        )!,
      );
    }

    const needsStudentJoin = !!filters?.q;
    const baseFrom = needsStudentJoin
      ? this.db.select().from(interviews).leftJoin(students, eq(students.id, interviews.studentId))
      : this.db.select().from(interviews);

    const orderDirection = filters?.sortOrder === 'asc' ? asc : desc;
    let orderClause = orderDirection(interviews.number);
    if (filters?.sortBy === 'date' || filters?.sortBy === 'createdAt') {
      orderClause = orderDirection(interviews.createdAt);
    } else if (filters?.sortBy === 'status') {
      orderClause = orderDirection(interviews.status);
    }

    if (!filters?.page && !filters?.limit) {
      const [allRows, [year]] = await Promise.all([
        (needsStudentJoin
          ? this.db
              .select({ interview: interviews })
              .from(interviews)
              .leftJoin(students, eq(students.id, interviews.studentId))
              .where(and(...conditions))
          : this.db
              .select({ interview: interviews })
              .from(interviews)
              .where(and(...conditions))
        ).orderBy(orderClause),
        this.db
          .select({ label: schoolYears.label })
          .from(schoolYears)
          .where(eq(schoolYears.id, scope.yearId)),
      ]);

      return allRows.map((r) =>
        this.toInterviewView(r.interview, year?.label ?? '', undefined),
      ) as any;
    }

    const [rows, [countRow], [year]] = await Promise.all([
      (needsStudentJoin
        ? this.db
            .select({ interview: interviews })
            .from(interviews)
            .leftJoin(students, eq(students.id, interviews.studentId))
            .where(and(...conditions))
        : this.db
            .select({ interview: interviews })
            .from(interviews)
            .where(and(...conditions))
      )
        .orderBy(orderClause)
        .limit(limit)
        .offset(offset),
      (needsStudentJoin
        ? this.db
            .select({ count: sql<number>`count(*)` })
            .from(interviews)
            .leftJoin(students, eq(students.id, interviews.studentId))
            .where(and(...conditions))
        : this.db
            .select({ count: sql<number>`count(*)` })
            .from(interviews)
            .where(and(...conditions))
      ),
      this.db
        .select({ label: schoolYears.label })
        .from(schoolYears)
        .where(eq(schoolYears.id, scope.yearId)),
    ]);

    return {
      items: rows.map((r) =>
        this.toInterviewView(r.interview, year?.label ?? '', undefined),
      ),
      total: Number(countRow?.count ?? 0),
    };
  }

  /** Interviews scheduled or conducted on one Algeria day (Today home, 2.19). */
  async listOnDate(scope: OwnerScope, date: string): Promise<InterviewView[]> {
    const start = new Date(`${date}T00:00:00+01:00`);
    const end = new Date(start.getTime() + 86400000);
    const rows = await this.db
      .select()
      .from(interviews)
      .where(
        and(
          eq(interviews.adviserId, scope.adviserId),
          eq(interviews.schoolYearId, scope.yearId),
          isNull(interviews.archivedAt),
          ne(interviews.status, 'CANCELLED'),
          or(
            and(gte(interviews.scheduledAt, start), lt(interviews.scheduledAt, end)),
            and(gte(interviews.conductedAt, start), lt(interviews.conductedAt, end)),
          ),
        ),
      )
      .orderBy(asc(interviews.scheduledAt), asc(interviews.id));

    const [year] = await this.db
      .select({ label: schoolYears.label })
      .from(schoolYears)
      .where(eq(schoolYears.id, scope.yearId));

    return rows.map((r) => this.toInterviewView(r, year?.label ?? '', undefined));
  }

  private toInterviewView(
    row: typeof interviews.$inferSelect,
    yearLabel: string,
    attendance?: Array<{ studentId: number; present: boolean; fullName?: string }>,
    student?: {
      id: number;
      fullName: string;
      normalizedName: string;
    } | null,
  ): InterviewView {
    return {
      id: row.id,
      adviserId: row.adviserId,
      schoolYearId: row.schoolYearId,
      number: row.number,
      formattedNumber: yearLabel ? formatInterviewNumber(yearLabel, row.number) : undefined,
      kind: row.kind,
      studentId: row.studentId,
      groupId: row.groupId,
      parentId: row.parentId ?? null,
      scheduledAt: row.scheduledAt ? row.scheduledAt.toISOString() : null,
      conductedAt: row.conductedAt ? row.conductedAt.toISOString() : null,
      status: row.status,
      diagnosisSnapshot: row.diagnosisSnapshot,
      tickedSupportKeys: row.tickedSupportKeys ?? [],
      selectedResourceIds: row.selectedResourceIds ?? EMPTY_SELECTED_RESOURCE_IDS,
      notes: row.notes,
      confidentialNotes: row.confidentialNotes,
      outcome: row.outcome,
      nextStep: row.nextStep,
      followUpId: row.followUpId,
      clientSubmissionId: row.clientSubmissionId,
      attendance,
      student,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string }; message?: string } | null;
  return e?.code === '23505' || e?.cause?.code === '23505' || /unique/i.test(e?.message ?? '');
}
