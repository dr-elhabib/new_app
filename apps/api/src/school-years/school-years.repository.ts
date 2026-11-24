import { Inject, Injectable } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { holidays, schoolYears, terms } from '../db/schema/index';

export interface SchoolYearRow {
  id: number;
  label: string;
  order: number;
  startsOn: string;
  endsOn: string;
}

export interface CalendarRow {
  terms: (typeof terms.$inferSelect)[];
  holidays: (typeof holidays.$inferSelect)[];
}

@Injectable()
export class SchoolYearsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async findPublished(executor: Executor = this.db): Promise<SchoolYearRow[]> {
    return executor
      .select({
        id: schoolYears.id,
        label: schoolYears.label,
        order: schoolYears.order,
        startsOn: schoolYears.startsOn,
        endsOn: schoolYears.endsOn,
      })
      .from(schoolYears)
      .where(eq(schoolYears.published, true))
      .orderBy(desc(schoolYears.order));
  }

  async findCalendar(id: number, executor: Executor = this.db): Promise<CalendarRow> {
    const yearTerms = await executor.select().from(terms).where(eq(terms.schoolYearId, id));
    const yearHolidays = await executor.select().from(holidays).where(eq(holidays.schoolYearId, id));
    return {
      terms: yearTerms,
      holidays: yearHolidays,
    };
  }
}
