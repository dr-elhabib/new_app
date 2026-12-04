import { Module, type OnModuleInit } from '@nestjs/common';
import { StepCheck } from '@oriachad/shared';
import { StepCheckRegistry } from '../common/step-check-registry';
import { ImportsModule } from '../imports/imports.module';
import { JobsModule } from '../jobs/jobs.module';
import { type ApiImportDefinition, ImportRegistry } from '../imports/registry';
import { ClassesController } from './classes.controller';
import { ClassesRepository } from './classes.repository';
import { ClassesService } from './classes.service';
import { ClassSpecialtyRepository } from './class-specialty.repository';
import { ClassSpecialtyService } from './class-specialty.service';
import { PurgeJob } from './purge.job';
import { PurgeRepository } from './purge.repository';
import { StudentImportDef } from './student-import.def';
import { StudentsController } from './students.controller';
import { StudentsRepository } from './students.repository';
import { StudentsService } from './students.service';

@Module({
  imports: [ImportsModule, JobsModule],
  controllers: [ClassesController, StudentsController],
  providers: [
    ClassesRepository,
    ClassesService,
    ClassSpecialtyRepository,
    ClassSpecialtyService,
    StudentsRepository,
    StudentsService,
    StudentImportDef,
    PurgeRepository,
    PurgeJob,
  ],
  exports: [ClassesService, ClassSpecialtyService, StudentsService, StudentImportDef],
})
export class StudentsModule implements OnModuleInit {
  constructor(
    private readonly registry: ImportRegistry,
    private readonly studentImportDef: StudentImportDef,
    private readonly stepChecks: StepCheckRegistry,
    private readonly studentsService: StudentsService,
  ) {}

  onModuleInit(): void {
    this.registry.register(this.studentImportDef as unknown as ApiImportDefinition<unknown>);
    this.stepChecks.registerCheck(StepCheck.STUDENTS_IMPORTED, (scope) =>
      this.studentsService.hasEnrolledStudents(scope),
    );
  }
}
