import { Inject, Injectable } from '@nestjs/common';
import { type JournalEntryView, type JournalReport, type JournalReportKind } from '@oriachad/shared';
import { and, asc, count, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  enrollments,
  followUps,
  guidanceGroupMembers,
  guidanceGroups,
  interviewAttendance,
  interviews,
  journalEntries,
  programItems,
  schoolYears,
  students,
  taskStepSnapshots,
  terms,
} from '../db/schema/index';

export type JournalEntryRow = typeof journalEntries.$inferSelect;

export function toJournalEntryView(e: JournalEntryRow): JournalEntryView {
  return {
    id: e.id,
    date: e.date,
    activityType: e.activityType,
    titleAr: e.titleAr,
    audience: e.audience,
    beneficiaries: e.beneficiaries,
    durationMinutes: e.durationMinutes,
    notes: e.notes,
    sourceKind: e.sourceKind ?? null,
    sourceId: e.sourceId,
  };
}

@Injectable()
export class JournalRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async listViews(
    executor: Executor = this.db,
    scope: OwnerScope,
    q: {
      from?: string;
      to?: string;
      type?: string;
      q?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ): Promise<{ items: JournalEntryView[]; total: number } | JournalEntryView[]> {
    const page = Math.max(1, Number(q.page || 1));
    const limit = Math.max(1, Math.min(100, Number(q.limit || 50)));
    const offset = (page - 1) * limit;

    const conditions = [
      ownedBy(journalEntries, scope),
      q.from ? gte(journalEntries.date, q.from) : undefined,
      q.to ? lte(journalEntries.date, q.to) : undefined,
      q.type ? eq(journalEntries.activityType, q.type as JournalEntryRow['activityType']) : undefined,
    ];
    if (q.q) {
      const search = q.q.trim();
      conditions.push(
        or(ilike(journalEntries.titleAr, `%${search}%`), ilike(journalEntries.notes, `%${search}%`))!,
      );
    }

    const orderDirection = q.sortOrder === 'asc' ? asc : desc;
    let orderClauses = [orderDirection(journalEntries.date), orderDirection(journalEntries.id)];
    if (q.sortBy === 'titleAr') {
      orderClauses = [orderDirection(journalEntries.titleAr), orderDirection(journalEntries.id)];
    } else if (q.sortBy === 'activityType' || q.sortBy === 'type') {
      orderClauses = [orderDirection(journalEntries.activityType), orderDirection(journalEntries.id)];
    } else if (q.sortBy === 'duration') {
      orderClauses = [
        orderDirection(journalEntries.durationMinutes),
        orderDirection(journalEntries.id),
      ];
    }

    if (!q.page && !q.limit) {
      const allRows = await executor
        .select()
        .from(journalEntries)
        .where(and(...conditions))
        .orderBy(...orderClauses);
      return allRows.map(toJournalEntryView);
    }

    const [rows, [countRow]] = await Promise.all([
      executor
        .select()
        .from(journalEntries)
        .where(and(...conditions))
        .orderBy(...orderClauses)
        .limit(limit)
        .offset(offset),
      executor
        .select({ count: sql<number>`count(*)` })
        .from(journalEntries)
        .where(and(...conditions)),
    ]);

    return { items: rows.map(toJournalEntryView), total: Number(countRow?.count ?? 0) };
  }

  async findOwnedById(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<JournalEntryRow | null> {
    const [row] = await executor
      .select()
      .from(journalEntries)
      .where(and(eq(journalEntries.id, id), ownedBy(journalEntries, scope)));
    return row ?? null;
  }

  async insert(
    executor: Executor = this.db,
    values: typeof journalEntries.$inferInsert,
  ): Promise<JournalEntryRow> {
    const [row] = await executor.insert(journalEntries).values(values).returning();
    return row!;
  }

  async update(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof journalEntries.$inferInsert>,
  ): Promise<JournalEntryRow> {
    const [row] = await executor
      .update(journalEntries)
      .set(values)
      .where(eq(journalEntries.id, id))
      .returning();
    return row!;
  }

  async deleteById(executor: Executor = this.db, id: number): Promise<void> {
    await executor.delete(journalEntries).where(eq(journalEntries.id, id));
  }

  async deleteDerived(
    executor: Executor = this.db,
    kind: 'TASK' | 'TASK_STEP' | 'INTERVIEW' | 'FOLLOW_UP',
    sourceId: number,
  ): Promise<void> {
    await executor
      .delete(journalEntries)
      .where(and(eq(journalEntries.sourceKind, kind), eq(journalEntries.sourceId, sourceId)));
  }

  async insertDerivedIgnoreConflicts(
    executor: Executor = this.db,
    values: typeof journalEntries.$inferInsert,
  ): Promise<void> {
    await executor.insert(journalEntries).values(values).onConflictDoNothing();
  }

  async buildReport(
    executor: Executor = this.db,
    scope: OwnerScope,
    kind: JournalReportKind,
    range: JournalReport['period'],
  ): Promise<JournalReport> {
    const where = and(
      ownedBy(journalEntries, scope),
      gte(journalEntries.date, range.from),
      lte(journalEntries.date, range.to),
    );
    const rows = await executor
      .select({
        activityType: journalEntries.activityType,
        count: count(),
        beneficiaries: sql<number>`coalesce(sum(${journalEntries.beneficiaries}), 0)::int`,
        minutes: sql<number>`coalesce(sum(${journalEntries.durationMinutes}), 0)::int`,
      })
      .from(journalEntries)
      .where(where)
      .groupBy(journalEntries.activityType)
      .orderBy(journalEntries.activityType);

    const report: JournalReport = { kind, period: range, rows };
    if (kind === 'daily' || kind === 'monthly') {
      report.entries = (
        await executor
          .select()
          .from(journalEntries)
          .where(where)
          .orderBy(asc(journalEntries.date), asc(journalEntries.id))
      ).map(toJournalEntryView);
    }
    return report;
  }

  async findTermDates(executor: Executor = this.db, yearId: number, term: string) {
    const [row] = await executor
      .select({ startsOn: terms.startsOn, endsOn: terms.endsOn })
      .from(terms)
      .where(and(eq(terms.schoolYearId, yearId), eq(terms.term, term as 'T1')));
    return row ?? null;
  }

  async findYearInfo(executor: Executor = this.db, yearId: number) {
    const [row] = await executor
      .select({ label: schoolYears.label, startsOn: schoolYears.startsOn, endsOn: schoolYears.endsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, yearId));
    return row ?? null;
  }

  async findProgramItemById(executor: Executor = this.db, id: number) {
    const [row] = await executor.select().from(programItems).where(eq(programItems.id, id));
    return row ?? null;
  }

  async findTaskStepById(executor: Executor = this.db, stepId: number) {
    const [row] = await executor
      .select({
        step: taskStepSnapshots,
        item: programItems,
      })
      .from(taskStepSnapshots)
      .innerJoin(programItems, eq(programItems.id, taskStepSnapshots.programItemId))
      .where(eq(taskStepSnapshots.id, stepId));
    return row ?? null;
  }

  async countActiveStudentsInClasses(
    executor: Executor = this.db,
    classIds: number[],
    schoolYearId: number,
  ): Promise<number> {
    if (classIds.length === 0) return 0;
    const [row] = await executor
      .select({ n: count() })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          inArray(enrollments.classId, classIds),
          eq(enrollments.schoolYearId, schoolYearId),
          eq(students.status, 'ACTIVE'),
        ),
      );
    return row?.n ?? 0;
  }

  async findInterviewById(executor: Executor = this.db, id: number) {
    const [row] = await executor.select().from(interviews).where(eq(interviews.id, id));
    return row ?? null;
  }

  async countPresentAttendance(executor: Executor = this.db, interviewId: number): Promise<number> {
    const [row] = await executor
      .select({ n: count() })
      .from(interviewAttendance)
      .where(
        and(eq(interviewAttendance.interviewId, interviewId), eq(interviewAttendance.present, true)),
      );
    return row?.n ?? 0;
  }

  async findGroupName(executor: Executor = this.db, groupId: number): Promise<string | null> {
    const [g] = await executor
      .select({ nameAr: guidanceGroups.nameAr })
      .from(guidanceGroups)
      .where(eq(guidanceGroups.id, groupId));
    return g?.nameAr ?? null;
  }

  async findFollowUpById(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select({
        fu: followUps,
        studentName: students.fullName,
        groupName: guidanceGroups.nameAr,
      })
      .from(followUps)
      .leftJoin(students, eq(students.id, followUps.studentId))
      .leftJoin(guidanceGroups, eq(guidanceGroups.id, followUps.groupId))
      .where(eq(followUps.id, id));
    return row ?? null;
  }

  async countGroupMembers(executor: Executor = this.db, groupId: number): Promise<number> {
    const [row] = await executor
      .select({ n: count() })
      .from(guidanceGroupMembers)
      .where(eq(guidanceGroupMembers.groupId, groupId));
    return row?.n ?? 0;
  }
}
