import { Controller, Get } from '@nestjs/common';
import type {
  GeneralStatisticsView,
  ProfessorStatListView,
  ProfessorsMainStatsView,
  StudentStatListView,
  StudentsMainStatsView,
} from '@oriachad/shared';
import { AdviserScoped, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { StatisticsService } from './statistics.service';

@AdviserScoped()
@Controller('statistics')
export class StatisticsController {
  constructor(private readonly statisticsService: StatisticsService) {}

  @Get('general')
  general(@Scope() scope: OwnerScope): Promise<GeneralStatisticsView> {
    return this.statisticsService.general(scope);
  }

  @Get('students/mains')
  studentsMains(@Scope() scope: OwnerScope): Promise<StudentsMainStatsView> {
    return this.statisticsService.studentsMains(scope);
  }

  @Get('students/breaks')
  studentsBreaks(@Scope() scope: OwnerScope): Promise<StudentStatListView> {
    return this.statisticsService.studentsBreaks(scope);
  }

  @Get('students/diseases')
  studentsDiseases(@Scope() scope: OwnerScope): Promise<StudentStatListView> {
    return this.statisticsService.studentsDiseases(scope);
  }

  @Get('students/needs')
  studentsNeeds(@Scope() scope: OwnerScope): Promise<StudentStatListView> {
    return this.statisticsService.studentsNeeds(scope);
  }

  @Get('students/orphans')
  studentsOrphans(@Scope() scope: OwnerScope): Promise<StudentStatListView> {
    return this.statisticsService.studentsOrphans(scope);
  }

  @Get('professors/mains')
  professorsMains(@Scope() scope: OwnerScope): Promise<ProfessorsMainStatsView> {
    return this.statisticsService.professorsMains(scope);
  }

  @Get('professors/breaks')
  professorsBreaks(@Scope() scope: OwnerScope): Promise<ProfessorStatListView> {
    return this.statisticsService.professorsBreaks(scope);
  }

  @Get('professors/coordinators')
  professorsCoordinators(@Scope() scope: OwnerScope): Promise<ProfessorStatListView> {
    return this.statisticsService.professorsCoordinators(scope);
  }
}
