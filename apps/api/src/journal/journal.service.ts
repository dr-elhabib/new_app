import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  type JournalCreateInput,
  type JournalEntryView,
  type JournalReport,
  type JournalReportKind,
  type JournalUpdateInput,
  todayInAlgiers,
} from '@oriachad/shared';
import { and, asc, count, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import { AppEvents } from '../common/events.service';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  enrollments,
  guidanceGroups,
  interviewAttendance,
  interviews,
  journalEntries,
  programItems,
  schoolYears,
  students,
  terms,
} from '../db/schema/index';

type Entry = typeof journalEntries.$inferSelect;
interface SourceEvent {
  adviserId: number;
  schoolYearId: number;
}

/** Fields an adviser may change on a derived (task / interview) entry. */
const AUTO_EDITABLE = new Set(['notes', 'durationMinutes', 'audience']);

@Injectable()
export class JournalService implements OnModuleInit {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly events: AppEvents,
  ) {}

  onModuleInit(): void {
    this.events.on('task.done', (e: SourceEvent & { programItemId: number }) => this.onTaskDone(e));
    this.events.on('task.reopened', (e: { programItemId: number }) =>
      this.removeDerived('TASK', e.programItemId),
    );
    this.events.on('interview.done', (e: SourceEvent & { interviewId: number }) =>
      this.onInterviewDone(e),
    );
  }

  async list(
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
      q.type ? eq(journalEntries.activityType, q.type as Entry['activityType']) : undefined,
    ];
    if (q.q) {
      const search = q.q.trim();
      conditions.push(
        or(
          ilike(journalEntries.titleAr, `%${search}%`),
          ilike(journalEntries.notes, `%${search}%`),
        )!,
      );
    }

    const orderDirection = q.sortOrder === 'asc' ? asc : desc;
    let orderClauses = [orderDirection(journalEntries.date), orderDirection(journalEntries.id)];
    if (q.sortBy === 'titleAr') {
      orderClauses = [orderDirection(journalEntries.titleAr), orderDirection(journalEntries.id)];
    } else if (q.sortBy === 'activityType' || q.sortBy === 'type') {
      orderClauses = [orderDirection(journalEntries.activityType), orderDirection(journalEntries.id)];
    } else if (q.sortBy === 'duration') {
      orderClauses = [orderDirection(journalEntries.durationMinutes), orderDirection(journalEntries.id)];
    }

    if (!q.page && !q.limit) {
      const allRows = await this.db
        .select()
        .from(journalEntries)
        .where(and(...conditions))
        .orderBy(...orderClauses);
      return allRows.map(toView);
    }

    const [rows, [countRow]] = await Promise.all([
      this.db
        .select()
        .from(journalEntries)
        .where(and(...conditions))
        .orderBy(...orderClauses)
        .limit(limit)
        .offset(offset),
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(journalEntries)
        .where(and(...conditions)),
    ]);

    return {
      items: rows.map(toView),
      total: Number(countRow?.count ?? 0),
    };
  }

  async create(scope: OwnerScope, input: JournalCreateInput): Promise<JournalEntryView> {
    const [row] = await this.db
      .insert(journalEntries)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        ...input,
        audience: input.audience ?? null,
        notes: input.notes ?? null,
      })
      .returning();
    return toView(row!);
  }

  async update(scope: OwnerScope, id: number, input: JournalUpdateInput): Promise<JournalEntryView> {
    const entry = await this.findOwned(scope, id);
    if (entry.sourceKind) {
      const locked = Object.keys(input).find((k) => !AUTO_EDITABLE.has(k));
      if (locked) throw new AppError(ErrorCode.VALIDATION, { field: locked });
    }
    const [row] = await this.db
      .update(journalEntries)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(journalEntries.id, id))
      .returning();
    return toView(row!);
  }

  async remove(scope: OwnerScope, id: number): Promise<void> {
    const entry = await this.findOwned(scope, id);
    // Derived entries follow their task or interview; reopen the task instead.
    if (entry.sourceKind) throw new AppError(ErrorCode.CONFLICT);
    await this.db.delete(journalEntries).where(eq(journalEntries.id, id));
  }

  async report(scope: OwnerScope, kind: JournalReportKind, period?: string): Promise<JournalReport> {
    const range = await this.range(scope, kind, period);
    const where = and(
      ownedBy(journalEntries, scope),
      gte(journalEntries.date, range.from),
      lte(journalEntries.date, range.to),
    );
    const rows = await this.db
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
        await this.db.select().from(journalEntries).where(where).orderBy(asc(journalEntries.date), asc(journalEntries.id))
      ).map(toView);
    }
    return report;
  }

  private async range(
    scope: OwnerScope,
    kind: JournalReportKind,
    period?: string,
  ): Promise<JournalReport['period']> {
    if (kind === 'daily') {
      const day = period ?? todayInAlgiers();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new AppError(ErrorCode.VALIDATION, { field: 'period' });
      return { label: day, from: day, to: day };
    }
    if (kind === 'monthly') {
      const month = period ?? todayInAlgiers().slice(0, 7);
      const m = /^(\d{4})-(\d{2})$/.exec(month);
      if (!m) throw new AppError(ErrorCode.VALIDATION, { field: 'period' });
      const last = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
      return { label: month, from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` };
    }
    if (kind === 'term') {
      const [term] = await this.db
        .select({ startsOn: terms.startsOn, endsOn: terms.endsOn })
        .from(terms)
        .where(and(eq(terms.schoolYearId, scope.yearId), eq(terms.term, (period ?? 'T1') as 'T1')));
      if (!term) throw new AppError(ErrorCode.NOT_FOUND, { field: 'period' });
      return { label: period ?? 'T1', from: term.startsOn, to: term.endsOn };
    }
    const [year] = await this.db
      .select({ label: schoolYears.label, startsOn: schoolYears.startsOn, endsOn: schoolYears.endsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, scope.yearId));
    if (!year) throw new AppError(ErrorCode.NOT_FOUND);
    return { label: year.label, from: year.startsOn, to: year.endsOn };
  }

  private async onTaskDone(e: SourceEvent & { programItemId: number }): Promise<void> {
    const [item] = await this.db.select().from(programItems).where(eq(programItems.id, e.programItemId));
    if (!item || !item.doneAt) return;
    let beneficiaries = 0;
    if (item.classIds.length > 0) {
      const [row] = await this.db
        .select({ n: count() })
        .from(enrollments)
        .innerJoin(students, eq(students.id, enrollments.studentId))
        .where(
          and(
            inArray(enrollments.classId, item.classIds),
            eq(enrollments.schoolYearId, item.schoolYearId),
            eq(students.status, 'ACTIVE'),
          ),
        );
      beneficiaries = row?.n ?? 0;
    }
    await this.db
      .insert(journalEntries)
      .values({
        adviserId: item.adviserId,
        schoolYearId: item.schoolYearId,
        date: todayInAlgiers(item.doneAt),
        activityType: 'TASK',
        titleAr: item.titleAr,
        beneficiaries,
        notes: item.feedback,
        sourceKind: 'TASK',
        sourceId: item.id,
      })
      .onConflictDoNothing();
  }

  private async onInterviewDone(e: SourceEvent & { interviewId: number }): Promise<void> {
    const [iv] = await this.db.select().from(interviews).where(eq(interviews.id, e.interviewId));
    if (!iv) return;
    const isGroup = iv.kind === 'GROUP';
    let beneficiaries = 1;
    let titleAr = `مقابلة رقم ${iv.number}`;
    if (isGroup) {
      const [row] = await this.db
        .select({ n: count() })
        .from(interviewAttendance)
        .where(and(eq(interviewAttendance.interviewId, iv.id), eq(interviewAttendance.present, true)));
      beneficiaries = row?.n ?? 0;
      if (iv.groupId) {
        const [g] = await this.db
          .select({ nameAr: guidanceGroups.nameAr })
          .from(guidanceGroups)
          .where(eq(guidanceGroups.id, iv.groupId));
        if (g) titleAr = `حصة إرشاد جماعي: ${g.nameAr}`;
      }
    }
    await this.db
      .insert(journalEntries)
      .values({
        adviserId: iv.adviserId,
        schoolYearId: iv.schoolYearId,
        date: todayInAlgiers(iv.conductedAt ?? new Date()),
        activityType: isGroup ? 'GROUP_SESSION' : 'INTERVIEW',
        titleAr,
        beneficiaries,
        sourceKind: 'INTERVIEW',
        sourceId: iv.id,
      })
      .onConflictDoNothing();
  }

  private async removeDerived(kind: 'TASK' | 'INTERVIEW', sourceId: number): Promise<void> {
    await this.db
      .delete(journalEntries)
      .where(and(eq(journalEntries.sourceKind, kind), eq(journalEntries.sourceId, sourceId)));
  }

  private async findOwned(scope: OwnerScope, id: number): Promise<Entry> {
    const [row] = await this.db
      .select()
      .from(journalEntries)
      .where(and(eq(journalEntries.id, id), ownedBy(journalEntries, scope)));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return row;
  }
}

function toView(e: Entry): JournalEntryView {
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
