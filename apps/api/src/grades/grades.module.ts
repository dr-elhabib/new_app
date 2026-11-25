import { Module, type OnModuleInit } from '@nestjs/common';
import { StepCheck } from '@oriachad/shared';
import { StepCheckRegistry } from '../common/step-check-registry';
import { ImportsModule } from '../imports/imports.module';
import { type ApiImportDefinition, ImportRegistry } from '../imports/registry';
import { StudentsModule } from '../students/students.module';
import { SubjectsModule } from '../subjects/subjects.module';
import { GradeImportDef } from './grade-import.def';
import { GradesController } from './grades.controller';
import { GradesRepository } from './grades.repository';
import { GradesService } from './grades.service';
import { LockService } from './lock.service';
import { MatchingService } from './matching.service';

@Module({
  imports: [ImportsModule, StudentsModule, SubjectsModule],
  controllers: [GradesController],
  providers: [GradesRepository, GradesService, LockService, MatchingService, GradeImportDef],
  exports: [GradesRepository, GradesService, LockService, MatchingService, GradeImportDef],
})
export class GradesModule implements OnModuleInit {
  constructor(
    private readonly registry: ImportRegistry,
    private readonly gradeImportDef: GradeImportDef,
    private readonly stepChecks: StepCheckRegistry,
    private readonly lock: LockService,
    private readonly gradesRepo: GradesRepository,
  ) {}

  onModuleInit(): void {
    this.registry.register(this.gradeImportDef as unknown as ApiImportDefinition<unknown, unknown>);
    this.stepChecks.registerCheck(StepCheck.GRADES_COMPLETE, async (scope, { term }) => {
      const { classes } = await this.lock.getCompleteness(scope, term ?? 'T1');
      return classes.length > 0 && classes.every((c) => c.percent === 100);
    });
    this.stepChecks.registerCheck(StepCheck.PREVIOUS_YEAR_GRADES_IMPORTED, (scope) =>
      this.gradesRepo.hasPreviousYearGrades(this.gradesRepo.executor, scope),
    );
  }
}
