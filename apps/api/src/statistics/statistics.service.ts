import { Injectable } from '@nestjs/common';
import type {
  GeneralStatisticsView,
  ProfessorStatListView,
  ProfessorsMainStatsView,
  StudentStatListView,
  StudentsMainStatsView,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { StatisticsRepository } from './statistics.repository';

@Injectable()
export class StatisticsService {
  constructor(private readonly repo: StatisticsRepository) {}

  general(scope: OwnerScope): Promise<GeneralStatisticsView> {
    return this.repo.getGeneral(this.repo.executor, scope);
  }

  studentsMains(scope: OwnerScope): Promise<StudentsMainStatsView> {
    return this.repo.getStudentsMains(this.repo.executor, scope);
  }

  studentsBreaks(scope: OwnerScope): Promise<StudentStatListView> {
    return this.repo.getStudentsListByFilter(this.repo.executor, scope, 'breaks');
  }

  studentsDiseases(scope: OwnerScope): Promise<StudentStatListView> {
    return this.repo.getStudentsListByFilter(this.repo.executor, scope, 'diseases');
  }

  studentsNeeds(scope: OwnerScope): Promise<StudentStatListView> {
    return this.repo.getStudentsListByFilter(this.repo.executor, scope, 'needs');
  }

  studentsOrphans(scope: OwnerScope): Promise<StudentStatListView> {
    return this.repo.getStudentsListByFilter(this.repo.executor, scope, 'orphans');
  }

  professorsMains(scope: OwnerScope): Promise<ProfessorsMainStatsView> {
    return this.repo.getProfessorsMains(this.repo.executor, scope);
  }

  professorsBreaks(scope: OwnerScope): Promise<ProfessorStatListView> {
    return this.repo.getProfessorsListByFilter(this.repo.executor, scope, 'breaks');
  }

  professorsCoordinators(scope: OwnerScope): Promise<ProfessorStatListView> {
    return this.repo.getProfessorsListByFilter(this.repo.executor, scope, 'coordinators');
  }
}
