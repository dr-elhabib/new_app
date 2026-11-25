import { Inject, Injectable } from '@nestjs/common';
import { type SchoolYearInput } from '@oriachad/shared';
import { and, asc, desc, eq, ilike, inArray, max } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { auditLog, holidays, schoolYears, terms } from '../db/schema/index';

export type SchoolYearRow = typeof schoolYears.$inferSelect;
export type TermRow = typeof terms.$inferSelect;
export type HolidayRow = typeof holidays.$inferSelect;

@Injectable()
export class SchoolYearsAdminRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async listWithDetails(
    executor: Executor = this.db,
    filters?: { status?: string; q?: string; sortBy?: string; sortOrder?: 'asc' | 'desc' },
  ) {
    const conditions = [];
    if (filters?.status === 'PUBLISHED') conditions.push(eq(schoolYears.published, true));
    else if (filters?.status === 'DRAFT') conditions.push(eq(schoolYears.published, false));
    if (filters?.q?.trim()) conditions.push(ilike(schoolYears.label, `%${filters.q.trim()}%`));

    const sortOrderFn = filters?.sortOrder === 'asc' ? asc : desc;
    let orderClause = [desc(schoolYears.order)];
    if (filters?.sortBy === 'label') orderClause = [sortOrderFn(schoolYears.label)];
    else if (filters?.sortBy === 'startsOn') orderClause = [sortOrderFn(schoolYears.startsOn)];
    else if (filters?.sortBy === 'endsOn') orderClause = [sortOrderFn(schoolYears.endsOn)];
    else if (filters?.sortBy === 'order') orderClause = [sortOrderFn(schoolYears.order)];
    else if (filters?.sortBy === 'id') orderClause = [sortOrderFn(schoolYears.id)];

    const baseQuery = executor.select().from(schoolYears);
    const years = await (conditions.length > 0
      ? baseQuery.where(and(...conditions)).orderBy(...orderClause)
      : baseQuery.orderBy(...orderClause));

    if (years.length === 0) return [];

    const yearIds = years.map((y) => y.id);
    const [allTerms, allHolidays] = await Promise.all([
      executor.select().from(terms).where(inArray(terms.schoolYearId, yearIds)),
      executor.select().from(holidays).where(inArray(holidays.schoolYearId, yearIds)),
    ]);

    const termsByYear = new Map<number, TermRow[]>();
    for (const t of allTerms) {
      const list = termsByYear.get(t.schoolYearId) ?? [];
      list.push(t);
      termsByYear.set(t.schoolYearId, list);
    }

    const holidaysByYear = new Map<number, HolidayRow[]>();
    for (const h of allHolidays) {
      const list = holidaysByYear.get(h.schoolYearId) ?? [];
      list.push(h);
      holidaysByYear.set(h.schoolYearId, list);
    }

    return years.map((year) => ({
      ...year,
      terms: termsByYear.get(year.id) ?? [],
      holidays: holidaysByYear.get(year.id) ?? [],
    }));
  }

  async findByLabel(executor: Executor = this.db, label: string): Promise<{ id: number } | null> {
    const [row] = await executor
      .select({ id: schoolYears.id })
      .from(schoolYears)
      .where(eq(schoolYears.label, label))
      .limit(1);
    return row ?? null;
  }

  async findById(executor: Executor = this.db, id: number): Promise<SchoolYearRow | null> {
    const [row] = await executor
      .select()
      .from(schoolYears)
      .where(eq(schoolYears.id, id))
      .limit(1);
    return row ?? null;
  }

  async getMaxOrder(executor: Executor = this.db): Promise<number> {
    const [row] = await executor.select({ maxOrder: max(schoolYears.order) }).from(schoolYears);
    return row?.maxOrder ?? 0;
  }

  async insertYear(
    executor: Executor,
    values: typeof schoolYears.$inferInsert,
  ): Promise<SchoolYearRow | null> {
    const [row] = await executor.insert(schoolYears).values(values).returning();
    return row ?? null;
  }

  async updateYear(
    executor: Executor,
    id: number,
    values: Partial<typeof schoolYears.$inferInsert>,
  ): Promise<void> {
    await executor.update(schoolYears).set(values).where(eq(schoolYears.id, id));
  }

  async replaceTermsAndHolidays(
    executor: Executor,
    schoolYearId: number,
    input: SchoolYearInput,
    clearExisting: boolean,
  ): Promise<void> {
    if (clearExisting) {
      await Promise.all([
        executor.delete(terms).where(eq(terms.schoolYearId, schoolYearId)),
        executor.delete(holidays).where(eq(holidays.schoolYearId, schoolYearId)),
      ]);
    }

    if (input.terms.length > 0) {
      await executor.insert(terms).values(
        input.terms.map((t) => ({
          schoolYearId,
          term: t.term,
          startsOn: t.startsOn,
          endsOn: t.endsOn,
          examStartsOn: t.examStartsOn ?? null,
          examEndsOn: t.examEndsOn ?? null,
        })),
      );
    }

    if (input.holidays.length > 0) {
      await executor.insert(holidays).values(
        input.holidays.map((h) => ({
          schoolYearId,
          label: h.label,
          startsOn: h.startsOn,
          endsOn: h.endsOn,
        })),
      );
    }
  }

  async recordAudit(executor: Executor, entry: typeof auditLog.$inferInsert): Promise<void> {
    await executor.insert(auditLog).values(entry);
  }
}
