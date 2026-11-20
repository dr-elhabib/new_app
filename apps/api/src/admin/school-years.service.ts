import { Inject, Injectable } from '@nestjs/common';
import { AppError, ErrorCode, type SchoolYearInput } from '@oriachad/shared';
import { and, asc, desc, eq, ilike, max } from 'drizzle-orm';
import { SchoolYearService } from '../access/school-year.service';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { auditLog, holidays, schoolYears, terms } from '../db/schema/index';

@Injectable()
export class SchoolYearsAdminService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly yearService: SchoolYearService,
  ) {}

  async listAll(filters?: { status?: string; q?: string; sortBy?: string; sortOrder?: 'asc' | 'desc' }) {
    const conditions = [];
    if (filters?.status === 'PUBLISHED') {
      conditions.push(eq(schoolYears.published, true));
    } else if (filters?.status === 'DRAFT') {
      conditions.push(eq(schoolYears.published, false));
    }
    if (filters?.q?.trim()) {
      conditions.push(ilike(schoolYears.label, `%${filters.q.trim()}%`));
    }

    const sortOrderFn = filters?.sortOrder === 'asc' ? asc : desc;
    let orderClause = [desc(schoolYears.order)];
    if (filters?.sortBy === 'label') {
      orderClause = [sortOrderFn(schoolYears.label)];
    } else if (filters?.sortBy === 'startsOn') {
      orderClause = [sortOrderFn(schoolYears.startsOn)];
    } else if (filters?.sortBy === 'endsOn') {
      orderClause = [sortOrderFn(schoolYears.endsOn)];
    } else if (filters?.sortBy === 'order') {
      orderClause = [sortOrderFn(schoolYears.order)];
    } else if (filters?.sortBy === 'id') {
      orderClause = [sortOrderFn(schoolYears.id)];
    }

    const baseQuery = this.db.select().from(schoolYears);
    const years = await (conditions.length > 0
      ? baseQuery.where(and(...conditions)).orderBy(...orderClause)
      : baseQuery.orderBy(...orderClause));

    const result = [];
    for (const year of years) {
      const yearTerms = await this.db
        .select()
        .from(terms)
        .where(eq(terms.schoolYearId, year.id));
      const yearHolidays = await this.db
        .select()
        .from(holidays)
        .where(eq(holidays.schoolYearId, year.id));
      result.push({
        ...year,
        terms: yearTerms,
        holidays: yearHolidays,
      });
    }
    return result;
  }

  async create(actorUserId: number, input: SchoolYearInput): Promise<{ id: number }> {
    const [existing] = await this.db
      .select({ id: schoolYears.id })
      .from(schoolYears)
      .where(eq(schoolYears.label, input.label))
      .limit(1);

    if (existing) {
      throw new AppError(ErrorCode.VALIDATION, {
        details: { issues: [{ field: 'label', message: 'السنة الدراسية موجودة مسبقاً' }] },
      });
    }

    let order = input.order;
    if (order === undefined) {
      const [maxRow] = await this.db.select({ maxOrder: max(schoolYears.order) }).from(schoolYears);
      order = (maxRow?.maxOrder ?? 0) + 1;
    }

    const [year] = await this.db
      .insert(schoolYears)
      .values({
        label: input.label,
        order,
        startsOn: input.startsOn,
        endsOn: input.endsOn,
        published: false,
      })
      .returning();

    if (!year) throw new Error('Failed to create school year');

    for (const t of input.terms) {
      await this.db.insert(terms).values({
        schoolYearId: year.id,
        term: t.term,
        startsOn: t.startsOn,
        endsOn: t.endsOn,
        examStartsOn: t.examStartsOn ?? null,
        examEndsOn: t.examEndsOn ?? null,
      });
    }

    if (input.holidays.length > 0) {
      for (const h of input.holidays) {
        await this.db.insert(holidays).values({
          schoolYearId: year.id,
          label: h.label,
          startsOn: h.startsOn,
          endsOn: h.endsOn,
        });
      }
    }

    await this.db.insert(auditLog).values({
      actorUserId,
      action: 'SCHOOL_YEAR_CREATED',
      targetType: 'school_year',
      targetId: String(year.id),
    });

    return { id: year.id };
  }

  async update(actorUserId: number, id: number, input: SchoolYearInput): Promise<void> {
    const [existing] = await this.db
      .select()
      .from(schoolYears)
      .where(eq(schoolYears.id, id))
      .limit(1);

    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(schoolYears)
      .set({
        label: input.label,
        startsOn: input.startsOn,
        endsOn: input.endsOn,
        ...(input.order !== undefined ? { order: input.order } : {}),
      })
      .where(eq(schoolYears.id, id));

    await this.db.delete(terms).where(eq(terms.schoolYearId, id));
    for (const t of input.terms) {
      await this.db.insert(terms).values({
        schoolYearId: id,
        term: t.term,
        startsOn: t.startsOn,
        endsOn: t.endsOn,
        examStartsOn: t.examStartsOn ?? null,
        examEndsOn: t.examEndsOn ?? null,
      });
    }

    await this.db.delete(holidays).where(eq(holidays.schoolYearId, id));
    if (input.holidays.length > 0) {
      for (const h of input.holidays) {
        await this.db.insert(holidays).values({
          schoolYearId: id,
          label: h.label,
          startsOn: h.startsOn,
          endsOn: h.endsOn,
        });
      }
    }

    this.yearService.invalidate();

    await this.db.insert(auditLog).values({
      actorUserId,
      action: 'SCHOOL_YEAR_UPDATED',
      targetType: 'school_year',
      targetId: String(id),
    });
  }

  async publish(actorUserId: number, id: number): Promise<void> {
    const [existing] = await this.db
      .select()
      .from(schoolYears)
      .where(eq(schoolYears.id, id))
      .limit(1);

    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(schoolYears)
      .set({ published: true })
      .where(eq(schoolYears.id, id));

    this.yearService.invalidate();

    await this.db.insert(auditLog).values({
      actorUserId,
      action: 'SCHOOL_YEAR_PUBLISHED',
      targetType: 'school_year',
      targetId: String(id),
    });
  }
}
