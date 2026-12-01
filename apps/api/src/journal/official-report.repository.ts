import { Inject, Injectable } from '@nestjs/common';
import type { JournalActivityType, OfficialDatedItemView, SchoolType } from '@oriachad/shared';
import { and, asc, eq, gte, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  classes,
  enrollments,
  diagnoses,
  establishments,
  followUps,
  guidanceGroupMembers,
  guidanceGroups,
  interviewAttendance,
  interviews,
  journalEntries,
  levels,
  programItems,
  streams,
  students,
  taskStepSnapshots,
  tcCategories,
  technicalCards,
  users,
} from '../db/schema/index';
import type { CareSessionRow, LevelFact, ProgramActivityRow, SectorCountRow } from './official-report.mapper';

export interface ReportContextRow {
  establishmentSchoolType: SchoolType | null;
  userSchoolType: SchoolType | null;
  adviserName: string;
}

interface DateRange {
  from: string;
  to: string;
}

const NO_LEVEL: LevelFact = { levelCode: null, levelNameAr: null, levelOrder: null };

/** An interview's calendar day in Africa/Algiers, matching how the journal derives dates. */
const interviewDay = sql`(${interviews.conductedAt} AT TIME ZONE 'Africa/Algiers')::date`;

@Injectable()
export class OfficialReportRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async reportContext(executor: Executor, scope: OwnerScope): Promise<ReportContextRow> {
    const [row] = await executor
      .select({
        establishmentSchoolType: establishments.schoolType,
        userSchoolType: users.schoolType,
        adviserName: users.fullName,
      })
      .from(users)
      .leftJoin(establishments, eq(establishments.id, users.establishmentId))
      .where(eq(users.id, scope.adviserId))
      .limit(1);
    return row ?? { establishmentSchoolType: null, userSchoolType: null, adviserName: '' };
  }

  /** Enrolled students by level, stream, sex and repeating; leavers stay until the day they left. */
  async sectorCounts(executor: Executor, scope: OwnerScope, range: DateRange): Promise<SectorCountRow[]> {
    const count = sql<number>`count(*)::int`;
    return executor
      .select({
        levelCode: levels.code,
        levelNameAr: levels.nameAr,
        levelOrder: levels.orderIndex,
        streamCode: streams.code,
        streamNameAr: streams.nameAr,
        sex: students.sex,
        repeating: enrollments.repeating,
        count,
      })
      .from(enrollments)
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.specialtyId))
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          ownedBy(classes, scope),
          isNull(classes.archivedAt),
          or(isNull(students.leftOn), gte(students.leftOn, range.from)),
        ),
      )
      .groupBy(levels.code, levels.nameAr, levels.orderIndex, streams.code, streams.nameAr, students.sex, enrollments.repeating)
      .orderBy(asc(levels.orderIndex), asc(streams.code), asc(students.sex), asc(enrollments.repeating));
  }

  /** Non-cancelled program items overlapping the range, with category, step progress and levels. */
  async programActivities(executor: Executor, scope: OwnerScope, range: DateRange): Promise<ProgramActivityRow[]> {
    const steps = executor
      .select({
        programItemId: taskStepSnapshots.programItemId,
        totalSteps: sql<number>`count(*)::int`.as('total_steps'),
        doneSteps: sql<number>`count(${taskStepSnapshots.doneOn})::int`.as('done_steps'),
      })
      .from(taskStepSnapshots)
      .innerJoin(programItems, eq(programItems.id, taskStepSnapshots.programItemId))
      .where(
        and(
          ownedBy(programItems, scope),
          isNull(programItems.archivedAt),
          ne(programItems.status, 'CANCELLED'),
          lte(programItems.plannedStart, range.to),
          gte(programItems.plannedEnd, range.from),
        ),
      )
      .groupBy(taskStepSnapshots.programItemId)
      .as('steps');

    const items = await executor
      .select({
        programItemId: programItems.id,
        titleAr: programItems.titleAr,
        plannedStart: programItems.plannedStart,
        plannedEnd: programItems.plannedEnd,
        status: programItems.status,
        categoryCode: tcCategories.code,
        classIds: programItems.classIds,
        classCount: sql<number>`jsonb_array_length(${programItems.classIds})::int`,
        totalSteps: sql<number>`coalesce(${steps.totalSteps}, 0)::int`,
        doneSteps: sql<number>`coalesce(${steps.doneSteps}, 0)::int`,
        feedback: programItems.feedback,
      })
      .from(programItems)
      .leftJoin(technicalCards, eq(technicalCards.id, programItems.technicalCardId))
      .leftJoin(tcCategories, eq(tcCategories.id, technicalCards.categoryId))
      .leftJoin(steps, eq(steps.programItemId, programItems.id))
      .where(
        and(
          ownedBy(programItems, scope),
          isNull(programItems.archivedAt),
          ne(programItems.status, 'CANCELLED'),
          lte(programItems.plannedStart, range.to),
          gte(programItems.plannedEnd, range.from),
        ),
      )
      .orderBy(asc(programItems.plannedStart), asc(programItems.id));

    const levelByClass = await this.levelNamesByClass(executor, scope, items.flatMap((i) => i.classIds));

    return items.map(({ classIds, ...item }) => {
      const unique = new Map<string, number>();
      for (const id of classIds) {
        const level = levelByClass.get(id);
        if (level) unique.set(level.nameAr, level.order);
      }
      const levelNamesAr = [...unique].sort((a, b) => a[1] - b[1]).map(([name]) => name);
      return { ...item, levelNamesAr };
    });
  }

  /** DONE interviews held in the range; group sessions list one level per present attendee. */
  async interviewSessions(executor: Executor, scope: OwnerScope, range: DateRange): Promise<CareSessionRow[]> {
    const rows = await executor
      .select({
        id: interviews.id,
        kind: interviews.kind,
        withParent: interviews.withParent,
        topicAr: sql<string | null>`${interviews.diagnosisSnapshot}->>'titleAr'`,
        studentId: interviews.studentId,
      })
      .from(interviews)
      .where(
        and(
          ownedBy(interviews, scope),
          isNull(interviews.archivedAt),
          eq(interviews.status, 'DONE'),
          sql`${interviewDay} >= ${range.from}::date`,
          sql`${interviewDay} <= ${range.to}::date`,
        ),
      )
      .orderBy(asc(interviews.conductedAt), asc(interviews.id));

    const groupIds = rows.filter((r) => r.kind === 'GROUP').map((r) => r.id);
    const attendees = await this.presentAttendees(executor, scope, groupIds);
    const levelOf = await this.studentLevels(
      executor,
      scope,
      [...rows.map((r) => r.studentId), ...[...attendees.values()].flat()],
    );
    return rows.map(({ studentId, kind, ...row }) => ({
      ...row,
      kind: kind === 'GROUP' ? 'GROUP' : 'INDIVIDUAL',
      levels:
        kind === 'GROUP'
          ? (attendees.get(row.id) ?? []).map((id) => levelOf.get(id) ?? NO_LEVEL)
          : [studentId === null ? NO_LEVEL : (levelOf.get(studentId) ?? NO_LEVEL)],
    }));
  }

  /** Non-archived follow-ups open at any point in the range; group cases list one level per member. */
  async followUpCases(executor: Executor, scope: OwnerScope, range: DateRange): Promise<CareSessionRow[]> {
    const rows = await executor
      .select({
        id: followUps.id,
        kind: followUps.kind,
        topicAr: diagnoses.titleAr,
        studentId: followUps.studentId,
        groupId: followUps.groupId,
      })
      .from(followUps)
      .leftJoin(diagnoses, eq(diagnoses.id, followUps.diagnosisId))
      .where(
        and(
          ownedBy(followUps, scope),
          isNull(followUps.archivedAt),
          lte(followUps.openedOn, range.to),
          or(isNull(followUps.closedOn), gte(followUps.closedOn, range.from)),
        ),
      )
      .orderBy(asc(followUps.openedOn), asc(followUps.id));

    const groupIds = rows.flatMap((r) => (r.kind === 'GROUP' && r.groupId !== null ? [r.groupId] : []));
    const members = await this.groupMembers(executor, scope, groupIds);
    const levelOf = await this.studentLevels(
      executor,
      scope,
      [...rows.map((r) => r.studentId), ...[...members.values()].flat()],
    );
    return rows.map(({ studentId, groupId, kind, ...row }) => ({
      ...row,
      kind: kind === 'GROUP' ? 'GROUP' : 'INDIVIDUAL',
      withParent: false,
      levels:
        kind === 'GROUP'
          ? (members.get(groupId ?? -1) ?? []).map((id) => levelOf.get(id) ?? NO_LEVEL)
          : [studentId === null ? NO_LEVEL : (levelOf.get(studentId) ?? NO_LEVEL)],
    }));
  }

  /** Journal entries of the given types dated within the range. */
  async journalItems(
    executor: Executor,
    scope: OwnerScope,
    range: DateRange,
    types: readonly JournalActivityType[],
  ): Promise<OfficialDatedItemView[]> {
    if (types.length === 0) return [];
    return executor
      .select({ date: journalEntries.date, titleAr: journalEntries.titleAr })
      .from(journalEntries)
      .where(
        and(
          ownedBy(journalEntries, scope),
          gte(journalEntries.date, range.from),
          lte(journalEntries.date, range.to),
          inArray(journalEntries.activityType, [...types]),
        ),
      )
      .orderBy(asc(journalEntries.date), asc(journalEntries.id));
  }

  /** One query: interview id → ids of its present attendees. */
  private async presentAttendees(
    executor: Executor,
    scope: OwnerScope,
    interviewIds: number[],
  ): Promise<Map<number, number[]>> {
    if (interviewIds.length === 0) return new Map();
    const rows = await executor
      .select({ owner: interviewAttendance.interviewId, studentId: interviewAttendance.studentId })
      .from(interviewAttendance)
      .innerJoin(interviews, eq(interviews.id, interviewAttendance.interviewId))
      .where(
        and(
          ownedBy(interviews, scope),
          eq(interviewAttendance.present, true),
          inArray(interviewAttendance.interviewId, interviewIds),
        ),
      );
    return groupIdsByOwner(rows);
  }

  /** One query: guidance group id → ids of its members. */
  private async groupMembers(
    executor: Executor,
    scope: OwnerScope,
    groupIds: number[],
  ): Promise<Map<number, number[]>> {
    const ids = [...new Set(groupIds)];
    if (ids.length === 0) return new Map();
    const rows = await executor
      .select({ owner: guidanceGroupMembers.groupId, studentId: guidanceGroupMembers.studentId })
      .from(guidanceGroupMembers)
      .innerJoin(guidanceGroups, eq(guidanceGroups.id, guidanceGroupMembers.groupId))
      .where(and(ownedBy(guidanceGroups, scope), inArray(guidanceGroupMembers.groupId, ids)));
    return groupIdsByOwner(rows);
  }

  /** One query: student id → the level of their class this year. */
  private async studentLevels(
    executor: Executor,
    scope: OwnerScope,
    studentIds: (number | null)[],
  ): Promise<Map<number, LevelFact>> {
    const ids = [...new Set(studentIds.filter((id): id is number => id !== null))];
    if (ids.length === 0) return new Map();
    const rows = await executor
      .select({
        studentId: enrollments.studentId,
        levelCode: levels.code,
        levelNameAr: levels.nameAr,
        levelOrder: levels.orderIndex,
      })
      .from(enrollments)
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          ownedBy(classes, scope),
          inArray(enrollments.studentId, ids),
        ),
      );
    const byStudent = new Map<number, LevelFact>();
    for (const { studentId, ...fact } of rows) byStudent.set(studentId, fact);
    return byStudent;
  }

  /** One query for every referenced class: class id → its level. */
  private async levelNamesByClass(
    executor: Executor,
    scope: OwnerScope,
    classIds: number[],
  ): Promise<Map<number, NamedLevel>> {
    const ids = [...new Set(classIds)];
    if (ids.length === 0) return new Map();
    const rows = await executor
      .select({ id: classes.id, nameAr: levels.nameAr, order: levels.orderIndex })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .where(and(ownedBy(classes, scope), inArray(classes.id, ids)));
    const byClass = new Map<number, NamedLevel>();
    for (const row of rows) byClass.set(row.id, { nameAr: row.nameAr, order: row.order });
    return byClass;
  }
}

interface NamedLevel {
  nameAr: string;
  order: number;
}

function groupIdsByOwner(rows: { owner: number; studentId: number }[]): Map<number, number[]> {
  const byOwner = new Map<number, number[]>();
  for (const { owner, studentId } of rows) {
    const list = byOwner.get(owner);
    if (list) list.push(studentId);
    else byOwner.set(owner, [studentId]);
  }
  return byOwner;
}
