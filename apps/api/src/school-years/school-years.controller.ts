import { Controller, Get, Inject, Param, ParseIntPipe } from '@nestjs/common';
import { UserRole } from '@oriachad/shared';
import { desc, eq } from 'drizzle-orm';
import { Roles } from '../access/decorators';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { holidays, schoolYears, terms } from '../db/schema/index';

export interface SchoolYearDto {
  id: number;
  label: string;
  order: number;
  startsOn: string;
  endsOn: string;
}

@Controller('school-years')
export class SchoolYearsController {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Published years, newest first (header year selector). */
  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @Get()
  list(): Promise<SchoolYearDto[]> {
    return this.db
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

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @Get(':id/calendar')
  async calendar(@Param('id', ParseIntPipe) id: number) {
    const yearTerms = await this.db.select().from(terms).where(eq(terms.schoolYearId, id));
    const yearHolidays = await this.db.select().from(holidays).where(eq(holidays.schoolYearId, id));
    return {
      terms: yearTerms,
      holidays: yearHolidays,
    };
  }
}

