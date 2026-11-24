import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { UserRole } from '@oriachad/shared';
import { Roles } from '../access/decorators';
import { type CalendarDto, type SchoolYearDto, SchoolYearsService } from './school-years.service';

export type { SchoolYearDto, CalendarDto };

@Controller('school-years')
export class SchoolYearsController {
  constructor(private readonly schoolYearsService: SchoolYearsService) {}

  /** Published years, newest first (header year selector). */
  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @Get()
  list(): Promise<SchoolYearDto[]> {
    return this.schoolYearsService.list();
  }

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @Get(':id/calendar')
  calendar(@Param('id', ParseIntPipe) id: number): Promise<CalendarDto> {
    return this.schoolYearsService.calendar(id);
  }
}
