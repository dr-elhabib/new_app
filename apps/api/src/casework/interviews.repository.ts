import { Inject, Injectable } from '@nestjs/common';
import {
  type DiagnosisSnapshot,
  EMPTY_SELECTED_RESOURCE_IDS,
  formatInterviewNumber,
  type InterviewStatus,
  type InterviewStatusCounts,
  type InterviewView,
  isParentInterview,
  PARENT_INTERVIEW_PREFIX,
  type SelectSupportsInput,
  type SelectSupportsView,
} from '@oriachad/shared';
import { and, asc, desc, eq, gte, ilike, inArray, isNull, lt, lte, ne, not, or, sql } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import { ownedBy } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  classes,
  diagnoses,
  directionSheds,
  enrollments,
  followUps,
  guidanceGroups,
  interviewAttendance,
  interviews,
  interviewSelectSupports,
  requiredProcedures,
  schoolYears,
  students,
  supportCounselors,
  supportStudents,
  users,
} from '../db/schema/index';

export interface InterviewListFilters {
  from?: string;
  to?: string;
  studentId?: number;
  status?: InterviewStatus;
  kind?: 'INDIVIDUAL' | 'GROUP';
  withParent?: boolean;
  q?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

type InterviewRow = typeof interviews.$inferSelect;
type AttendanceItem = { studentId: number; present: boolean; fullName?: string; classCode?: string };
type StudentSummary = {
  id: number;
  fullName: string;
  normalizedName: string;
  classCode?: string | null;
};
type GroupSummary = { id: number; nameAr: string };

@Injectable()
export class InterviewsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  /**
   * Lock the adviser user row for update to serialize sequential interview numbering
   * within the active Unit of Work (clean-code-backend §9).
   */
  async lockAdviserSequence(executor: Executor = this.db, adviserId: number): Promise<void> {
    await executor
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, adviserId))
      .for('update');
  }

  /**
   * Calculate next sequential number for adviser & school year within the Unit of Work.
   */
  async getNextNumber(
    executor: Executor = this.db,
    adviserId: number,
    schoolYearId: number,
  ): Promise<number> {
    const [maxRow] = await executor
      .select({ maxNumber: sql<number>`coalesce(max(${interviews.number}), 0)` })
      .from(interviews)
      .where(
        and(
          eq(interviews.adviserId, adviserId),
          eq(interviews.schoolYearId, schoolYearId),
        ),
      );
    return Number(maxRow?.maxNumber ?? 0) + 1;
  }

  async findByClientSubmissionId(
    executor: Executor = this.db,
    scope: OwnerScope,
    submissionId: string,
  ): Promise<InterviewRow | null> {
    const [row] = await executor
      .select()
      .from(interviews)
      .where(
        and(
          ownedBy(interviews, scope),
          eq(interviews.clientSubmissionId, submissionId),
        ),
      );
    return row ?? null;
  }

  async findIdByClientSubmissionId(
    executor: Executor = this.db,
    scope: OwnerScope,
    submissionId: string,
  ): Promise<number | null> {
    const [row] = await executor
      .select({ id: interviews.id })
      .from(interviews)
      .where(
        and(
          eq(interviews.adviserId, scope.adviserId),
          eq(interviews.clientSubmissionId, submissionId),
        ),
      );
    return row?.id ?? null;
  }

  async claimClientSubmissionId(
    executor: Executor = this.db,
    scope: OwnerScope,
    interviewId: number,
    clientSubmissionId: string,
  ): Promise<InterviewRow | null> {
    const [claimed] = await executor
      .update(interviews)
      .set({ clientSubmissionId })
      .where(
        and(
          eq(interviews.id, interviewId),
          eq(interviews.adviserId, scope.adviserId),
          isNull(interviews.clientSubmissionId),
        ),
      )
      .returning();
    return claimed ?? null;
  }

  async findOwnedById(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<InterviewRow | null> {
    const [row] = await executor
      .select()
      .from(interviews)
      .where(
        and(
          ownedBy(interviews, scope),
          eq(interviews.id, id),
          isNull(interviews.archivedAt),
        ),
      );
    return row ?? null;
  }

  async insert(
    executor: Executor = this.db,
    values: typeof interviews.$inferInsert,
  ): Promise<InterviewRow> {
    const [inserted] = await executor.insert(interviews).values(values).returning();
    return inserted!;
  }

  async update(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
    values: Partial<typeof interviews.$inferInsert>,
  ): Promise<InterviewRow | null> {
    const [updated] = await executor
      .update(interviews)
      .set(values)
      .where(and(ownedBy(interviews, scope), eq(interviews.id, id)))
      .returning();
    return updated ?? null;
  }

  async touchFollowUpActivity(
    executor: Executor = this.db,
    scope: OwnerScope,
    followUpId: number,
    day: string,
  ): Promise<void> {
    await executor
      .update(followUps)
      .set({
        lastActivityOn: sql`greatest(${followUps.lastActivityOn}, ${day}::date)`,
        updatedAt: new Date(),
      })
      .where(and(eq(followUps.id, followUpId), ownedBy(followUps, scope)));
  }

  async diagnosisExists(executor: Executor = this.db, diagnosisId: number): Promise<boolean> {
    const [diag] = await executor
      .select({ id: diagnoses.id })
      .from(diagnoses)
      .where(eq(diagnoses.id, diagnosisId));
    return Boolean(diag);
  }

  async upsertSelectSupports(
    executor: Executor = this.db,
    interviewId: number,
    input: SelectSupportsInput,
  ): Promise<SelectSupportsView> {
    const payload = {
      supportStudentIds: input.supportStudentIds ?? [],
      supportCounselorIds: input.supportCounselorIds ?? [],
      requiredProcedureIds: input.requiredProcedureIds ?? [],
      directionShedIds: input.directionShedIds ?? [],
    };
    const [row] = await executor
      .insert(interviewSelectSupports)
      .values({
        interviewId,
        diagnosisId: input.diagnosisId,
        ...payload,
      })
      .onConflictDoUpdate({
        target: [interviewSelectSupports.interviewId, interviewSelectSupports.diagnosisId],
        set: { ...payload, updatedAt: new Date() },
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

  async findSelectSupports(
    executor: Executor = this.db,
    interviewId: number,
    diagnosisId: number,
  ): Promise<SelectSupportsView | null> {
    const [row] = await executor
      .select()
      .from(interviewSelectSupports)
      .where(
        and(
          eq(interviewSelectSupports.interviewId, interviewId),
          eq(interviewSelectSupports.diagnosisId, diagnosisId),
        ),
      );
    if (!row) return null;
    return {
      diagnosisId: row.diagnosisId,
      supportStudentIds: row.supportStudentIds,
      supportCounselorIds: row.supportCounselorIds,
      requiredProcedureIds: row.requiredProcedureIds,
      directionShedIds: row.directionShedIds,
    };
  }

  /**
   * Append any newly selected support resources that are not yet present in the
   * interview's diagnosis snapshot.
   */
  async enrichSnapshotWithSelectedResources(
    executor: Executor = this.db,
    snapshot: DiagnosisSnapshot,
    input: SelectSupportsInput,
  ): Promise<DiagnosisSnapshot> {
    const targetItem = snapshot.items?.find((it) => it.id === input.diagnosisId);
    const missingFromBoth = <T extends { id: number }>(
      topList: T[] | undefined,
      itemList: T[] | undefined,
      requested: number[] | undefined,
    ) => {
      const topSeen = new Set((topList ?? []).map((x) => x.id));
      const itemSeen = new Set((itemList ?? []).map((x) => x.id));
      return (requested ?? []).filter((id) => !topSeen.has(id) || (targetItem ? !itemSeen.has(id) : false));
    };

    const needStudentIds = missingFromBoth(
      snapshot.supportStudents,
      targetItem?.supportStudents,
      input.supportStudentIds,
    );
    const needCounselorIds = missingFromBoth(
      snapshot.supportCounselors,
      targetItem?.supportCounselors,
      input.supportCounselorIds,
    );
    const needProcIds = missingFromBoth(
      snapshot.requiredProcedures,
      targetItem?.requiredProcedures,
      input.requiredProcedureIds,
    );
    const needDirIds = missingFromBoth(
      snapshot.directionSheds,
      targetItem?.directionSheds,
      input.directionShedIds,
    );

    const [newStudents, newCounselors, newProcs, newDirs] = await Promise.all([
      needStudentIds.length
        ? executor.select().from(supportStudents).where(inArray(supportStudents.id, needStudentIds))
        : Promise.resolve([]),
      needCounselorIds.length
        ? executor.select().from(supportCounselors).where(inArray(supportCounselors.id, needCounselorIds))
        : Promise.resolve([]),
      needProcIds.length
        ? executor.select().from(requiredProcedures).where(inArray(requiredProcedures.id, needProcIds))
        : Promise.resolve([]),
      needDirIds.length
        ? executor.select().from(directionSheds).where(inArray(directionSheds.id, needDirIds))
        : Promise.resolve([]),
    ]);

    const mapRichResource = (r: typeof supportStudents.$inferSelect) => ({
      id: r.id,
      nameAr: r.nameAr,
      url: r.url ?? null,
      fileName: r.fileName ?? null,
      fileType: r.fileType ?? null,
      adviserId: r.adviserId ?? undefined,
      isPublished: r.isPublished ?? undefined,
      description: r.description ?? null,
      sec1Title: r.sec1Title ?? null,
      sec1Desc: r.sec1Desc ?? null,
      sec2Title: r.sec2Title ?? null,
      sec2Desc: r.sec2Desc ?? null,
      notice: r.notice ?? null,
    });

    const mergeUnique = <T extends { id: number }>(existing: T[] | undefined, added: T[]) => {
      const seen = new Set((existing ?? []).map((x) => x.id));
      return [...(existing ?? []), ...added.filter((x) => !seen.has(x.id))];
    };

    const mappedStudents = newStudents.map(mapRichResource);
    const mappedCounselors = newCounselors.map(mapRichResource);
    const mappedProcs = newProcs.map((p) => ({
      id: p.id,
      nameAr: p.nameAr,
      badge: p.badge ?? null,
      description: p.description ?? null,
      party: p.party ?? null,
      timing: p.timing ?? null,
      registry: p.registry ?? null,
      steps: p.steps ?? null,
      notice: p.notice ?? null,
    }));
    const mappedDirs = newDirs.map((d) => ({
      id: d.id,
      nameAr: d.nameAr,
      badge: d.badge ?? null,
      badgeSub: d.badgeSub ?? null,
      description: d.description ?? null,
      goal: d.goal ?? null,
      method: d.method ?? null,
      tool: d.tool ?? null,
      axesTitle: d.axesTitle ?? null,
      axes: d.axes ?? null,
      tip: d.tip ?? null,
    }));

    const allStudents = mergeUnique(snapshot.supportStudents, mappedStudents);
    const allCounselors = mergeUnique(snapshot.supportCounselors, mappedCounselors);
    const allProcs = mergeUnique(snapshot.requiredProcedures, mappedProcs);
    const allDirs = mergeUnique(snapshot.directionSheds, mappedDirs);

    const pickRequested = <T extends { id: number }>(pool: T[], requestedIds: number[] | undefined) => {
      const reqSet = new Set(requestedIds ?? []);
      return pool.filter((x) => reqSet.has(x.id));
    };

    const nextItems = snapshot.items?.map((item) => {
      if (item.id !== input.diagnosisId) return item;
      return {
        ...item,
        supportStudents: mergeUnique(item.supportStudents, pickRequested(allStudents, input.supportStudentIds)),
        supportCounselors: mergeUnique(item.supportCounselors, pickRequested(allCounselors, input.supportCounselorIds)),
        requiredProcedures: mergeUnique(item.requiredProcedures, pickRequested(allProcs, input.requiredProcedureIds)),
        directionSheds: mergeUnique(item.directionSheds, pickRequested(allDirs, input.directionShedIds)),
      };
    });

    return {
      ...snapshot,
      supportStudents: allStudents,
      supportCounselors: allCounselors,
      requiredProcedures: allProcs,
      directionSheds: allDirs,
      ...(nextItems ? { items: nextItems } : {}),
    };
  }

  async findViewById(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<InterviewView | null> {
    const [row] = await executor
      .select()
      .from(interviews)
      .where(
        and(
          eq(interviews.id, id),
          eq(interviews.adviserId, scope.adviserId),
          isNull(interviews.archivedAt),
        ),
      );
    if (!row) return null;

    const [attendanceRows, yearLabel, student, group] = await Promise.all([
      executor
        .select({
          studentId: interviewAttendance.studentId,
          present: interviewAttendance.present,
          fullName: students.fullName,
        })
        .from(interviewAttendance)
        .leftJoin(students, eq(interviewAttendance.studentId, students.id))
        .where(eq(interviewAttendance.interviewId, id)),
      this.getYearLabel(executor, row.schoolYearId),
      row.studentId ? this.getStudentSummary(executor, row.studentId, row.schoolYearId) : Promise.resolve(null),
      row.groupId ? this.getGroupSummary(executor, row.groupId) : Promise.resolve(null),
    ]);

    return this.toView(
      row,
      yearLabel,
      attendanceRows.map((a) => ({
        studentId: a.studentId,
        present: a.present,
        fullName: a.fullName ?? undefined,
      })),
      student,
      group,
    );
  }

  async listViews(
    executor: Executor = this.db,
    scope: OwnerScope,
    filters?: InterviewListFilters,
  ): Promise<{ items: InterviewView[]; total: number; counts?: InterviewStatusCounts } | InterviewView[]> {
    const page = Math.max(1, Number(filters?.page || 1));
    const limit = Math.max(1, Math.min(100, Number(filters?.limit || 50)));
    const offset = (page - 1) * limit;

    const conditions = [
      eq(interviews.adviserId, scope.adviserId),
      eq(interviews.schoolYearId, scope.yearId),
      isNull(interviews.archivedAt),
    ];

    if (filters?.studentId) conditions.push(eq(interviews.studentId, filters.studentId));
    if (filters?.status) conditions.push(eq(interviews.status, filters.status));
    if (filters?.kind) conditions.push(eq(interviews.kind, filters.kind));
    if (filters?.withParent === true) {
      conditions.push(
        and(
          eq(interviews.kind, 'INDIVIDUAL'),
          or(eq(interviews.withParent, true), ilike(interviews.notes, `${PARENT_INTERVIEW_PREFIX}%`)),
        )!,
      );
    } else if (filters?.withParent === false) {
      conditions.push(
        and(
          eq(interviews.withParent, false),
          or(isNull(interviews.notes), not(ilike(interviews.notes, `${PARENT_INTERVIEW_PREFIX}%`))),
        )!,
      );
    }
    if (filters?.from) conditions.push(gte(interviews.createdAt, new Date(filters.from)));
    if (filters?.to) conditions.push(lte(interviews.createdAt, new Date(filters.to)));
    if (filters?.q) {
      const q = filters.q.trim();
      conditions.push(
        or(
          ilike(students.fullName, `%${q}%`),
          ilike(guidanceGroups.nameAr, `%${q}%`),
          ilike(interviews.notes, `%${q}%`),
          sql`${interviews.number}::text = ${q}`,
        )!,
      );
    }

    const orderDirection = filters?.sortOrder === 'asc' ? asc : desc;
    let orderClause = orderDirection(interviews.number);
    if (filters?.sortBy === 'date' || filters?.sortBy === 'createdAt') {
      orderClause = orderDirection(interviews.createdAt);
    } else if (filters?.sortBy === 'scheduledAt') {
      orderClause = orderDirection(sql`coalesce(${interviews.scheduledAt}, ${interviews.createdAt})`);
    } else if (filters?.sortBy === 'status') {
      orderClause = orderDirection(interviews.status);
    }

    const baseQuery = executor
      .select({
        interview: interviews,
        studentId: students.id,
        studentFullName: students.fullName,
        studentNormalizedName: students.normalizedName,
        classCode: classes.code,
        groupId: guidanceGroups.id,
        groupNameAr: guidanceGroups.nameAr,
      })
      .from(interviews)
      .leftJoin(students, eq(students.id, interviews.studentId))
      .leftJoin(
        enrollments,
        and(eq(enrollments.studentId, students.id), eq(enrollments.schoolYearId, scope.yearId)),
      )
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .leftJoin(guidanceGroups, eq(guidanceGroups.id, interviews.groupId))
      .where(and(...conditions));

    const countQuery = executor
      .select({ count: sql<number>`count(*)` })
      .from(interviews)
      .leftJoin(students, eq(students.id, interviews.studentId))
      .leftJoin(guidanceGroups, eq(guidanceGroups.id, interviews.groupId))
      .where(and(...conditions));

    const hasPagination = Boolean(filters?.page || filters?.limit);
    const [rows, [countRow], yearLabel, statusRows] = await Promise.all([
      hasPagination
        ? baseQuery.orderBy(orderClause).limit(limit).offset(offset)
        : baseQuery.orderBy(orderClause),
      countQuery,
      this.getYearLabel(executor, scope.yearId),
      hasPagination
        ? executor
            .select({ status: interviews.status, count: sql<number>`count(*)` })
            .from(interviews)
            .where(
              and(
                eq(interviews.adviserId, scope.adviserId),
                eq(interviews.schoolYearId, scope.yearId),
                isNull(interviews.archivedAt),
              ),
            )
            .groupBy(interviews.status)
        : Promise.resolve([]),
    ]);

    const groupInterviewIds = rows
      .filter((r) => r.interview.kind === 'GROUP')
      .map((r) => r.interview.id);
    const attendanceMap = await this.fetchGroupAttendanceMap(executor, scope.yearId, groupInterviewIds);

    const items = rows.map((r) => {
      const att = attendanceMap.get(r.interview.id);
      const student = r.studentId
        ? {
            id: r.studentId,
            fullName: r.studentFullName ?? '',
            normalizedName: r.studentNormalizedName ?? '',
            classCode: r.classCode ?? null,
          }
        : att && att.length > 0
          ? {
              id: att[0]!.studentId,
              fullName: att[0]!.fullName ?? '',
              normalizedName: '',
              classCode: att[0]!.classCode ?? null,
            }
          : null;

      const group = r.groupId ? { id: r.groupId, nameAr: r.groupNameAr ?? '' } : null;
      return this.toView(r.interview, yearLabel, att, student, group);
    });

    if (!hasPagination) return items;

    const counts: InterviewStatusCounts = {
      all: 0,
      scheduled: 0,
      inProgress: 0,
      done: 0,
      cancelled: 0,
    };
    for (const sr of statusRows) {
      const c = Number(sr.count ?? 0);
      counts.all += c;
      if (sr.status === 'SCHEDULED') counts.scheduled = c;
      else if (sr.status === 'IN_PROGRESS') counts.inProgress = c;
      else if (sr.status === 'DONE') counts.done = c;
      else if (sr.status === 'CANCELLED') counts.cancelled = c;
    }

    return { items, total: Number(countRow?.count ?? 0), counts };
  }

  async listViewsOnDate(
    executor: Executor = this.db,
    scope: OwnerScope,
    date: string,
  ): Promise<InterviewView[]> {
    const start = new Date(`${date}T00:00:00+01:00`);
    const end = new Date(start.getTime() + 86400000);

    const [rows, yearLabel] = await Promise.all([
      executor
        .select({
          interview: interviews,
          studentId: students.id,
          studentFullName: students.fullName,
          studentNormalizedName: students.normalizedName,
          classCode: classes.code,
          groupId: guidanceGroups.id,
          groupNameAr: guidanceGroups.nameAr,
        })
        .from(interviews)
        .leftJoin(students, eq(students.id, interviews.studentId))
        .leftJoin(
          enrollments,
          and(eq(enrollments.studentId, students.id), eq(enrollments.schoolYearId, scope.yearId)),
        )
        .leftJoin(classes, eq(classes.id, enrollments.classId))
        .leftJoin(guidanceGroups, eq(guidanceGroups.id, interviews.groupId))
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
        .orderBy(asc(interviews.scheduledAt), asc(interviews.id)),
      this.getYearLabel(executor, scope.yearId),
    ]);

    return rows.map((r) => {
      const student = r.studentId
        ? {
            id: r.studentId,
            fullName: r.studentFullName ?? '',
            normalizedName: r.studentNormalizedName ?? '',
            classCode: r.classCode ?? null,
          }
        : null;
      const group = r.groupId ? { id: r.groupId, nameAr: r.groupNameAr ?? '' } : null;
      return this.toView(r.interview, yearLabel, undefined, student, group);
    });
  }

  private async getYearLabel(executor: Executor, schoolYearId: number): Promise<string> {
    const [year] = await executor
      .select({ label: schoolYears.label })
      .from(schoolYears)
      .where(eq(schoolYears.id, schoolYearId));
    return year?.label ?? '';
  }

  private async getStudentSummary(
    executor: Executor,
    studentId: number,
    schoolYearId: number,
  ): Promise<StudentSummary | null> {
    const [st] = await executor
      .select({
        id: students.id,
        fullName: students.fullName,
        normalizedName: students.normalizedName,
        classCode: classes.code,
      })
      .from(students)
      .leftJoin(
        enrollments,
        and(eq(enrollments.studentId, students.id), eq(enrollments.schoolYearId, schoolYearId)),
      )
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .where(eq(students.id, studentId));

    return st
      ? {
          id: st.id,
          fullName: st.fullName,
          normalizedName: st.normalizedName,
          classCode: st.classCode ?? null,
        }
      : null;
  }

  private async getGroupSummary(executor: Executor, groupId: number): Promise<GroupSummary | null> {
    const [grp] = await executor
      .select({ id: guidanceGroups.id, nameAr: guidanceGroups.nameAr })
      .from(guidanceGroups)
      .where(eq(guidanceGroups.id, groupId));
    return grp ?? null;
  }

  private async fetchGroupAttendanceMap(
    executor: Executor,
    schoolYearId: number,
    groupInterviewIds: number[],
  ): Promise<Map<number, AttendanceItem[]>> {
    const map = new Map<number, AttendanceItem[]>();
    if (groupInterviewIds.length === 0) return map;

    const attRows = await executor
      .select({
        interviewId: interviewAttendance.interviewId,
        studentId: interviewAttendance.studentId,
        present: interviewAttendance.present,
        fullName: students.fullName,
        classCode: classes.code,
      })
      .from(interviewAttendance)
      .leftJoin(students, eq(students.id, interviewAttendance.studentId))
      .leftJoin(
        enrollments,
        and(eq(enrollments.studentId, students.id), eq(enrollments.schoolYearId, schoolYearId)),
      )
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .where(inArray(interviewAttendance.interviewId, groupInterviewIds));

    for (const a of attRows) {
      const list = map.get(a.interviewId) ?? [];
      list.push({
        studentId: a.studentId,
        present: a.present,
        fullName: a.fullName ?? undefined,
        classCode: a.classCode ?? undefined,
      });
      map.set(a.interviewId, list);
    }
    return map;
  }

  async hasDoneInterview(executor: Executor = this.db, scope: OwnerScope): Promise<boolean> {
    const [row] = await executor
      .select({ id: interviews.id })
      .from(interviews)
      .where(and(ownedBy(interviews, scope), eq(interviews.status, 'DONE'), isNull(interviews.archivedAt)))
      .limit(1);
    return Boolean(row);
  }

  toView(
    row: InterviewRow,
    yearLabel: string,
    attendance?: AttendanceItem[],
    student?: StudentSummary | null,
    group?: GroupSummary | null,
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
      withParent: row.withParent || isParentInterview({ notes: row.notes }),
      scheduledAt: row.scheduledAt ? row.scheduledAt.toISOString() : null,
      conductedAt: row.conductedAt ? row.conductedAt.toISOString() : null,
      status: row.status,
      diagnosisSnapshot: row.diagnosisSnapshot,
      diagnosisIds:
        row.diagnosisSnapshot?.diagnosisIds && row.diagnosisSnapshot.diagnosisIds.length > 0
          ? row.diagnosisSnapshot.diagnosisIds
          : row.diagnosisSnapshot?.items && row.diagnosisSnapshot.items.length > 0
            ? row.diagnosisSnapshot.items.map((it) => it.id)
            : row.diagnosisSnapshot?.id
              ? [row.diagnosisSnapshot.id]
              : [],
      tickedSupportKeys: row.tickedSupportKeys ?? [],
      selectedResourceIds: row.selectedResourceIds ?? EMPTY_SELECTED_RESOURCE_IDS,
      notes: row.notes,
      confidentialNotes: row.confidentialNotes,
      outcome: row.outcome,
      nextStep: row.nextStep,
      durationSeconds: row.durationSeconds,
      activityLogs: row.activityLogs ?? [],
      followUpId: row.followUpId,
      clientSubmissionId: row.clientSubmissionId,
      attendance,
      student,
      group,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
