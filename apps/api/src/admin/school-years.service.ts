import { Inject, Injectable } from '@nestjs/common';
import { AppError, ErrorCode, type SchoolYearInput } from '@oriachad/shared';
import { desc, eq } from 'drizzle-orm';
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

  async listAll(filters?: { status?: string; q?: string }) {
    let years = await this.db
      .select()
      .from(schoolYears)
      .orderBy(desc(schoolYears.startsOn));

    if (filters?.status === 'PUBLISHED') {
      years = years.filter((y) => y.published);
    } else if (filters?.status === 'DRAFT') {
      years = years.filter((y) => !y.published);
    }
    if (filters?.q?.trim()) {
      const q = filters.q.trim().toLowerCase();
      years = years.filter((y) => y.label.toLowerCase().includes(q));
    }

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

    const [year] = await this.db
      .insert(schoolYears)
      .values({
        label: input.label,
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
