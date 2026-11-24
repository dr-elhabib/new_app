import { Injectable } from '@nestjs/common';
import {
  type CalendarRow,
  type SchoolYearRow,
  SchoolYearsRepository,
} from './school-years.repository';

export type { SchoolYearRow as SchoolYearDto, CalendarRow as CalendarDto };

@Injectable()
export class SchoolYearsService {
  constructor(private readonly schoolYearsRepo: SchoolYearsRepository) {}

  list(): Promise<SchoolYearRow[]> {
    return this.schoolYearsRepo.findPublished();
  }

  calendar(id: number): Promise<CalendarRow> {
    return this.schoolYearsRepo.findCalendar(id);
  }
}
