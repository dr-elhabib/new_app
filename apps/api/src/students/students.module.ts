import { Module, type OnModuleInit } from '@nestjs/common';
import { ImportsModule } from '../imports/imports.module';
import { JobsModule } from '../jobs/jobs.module';
import { type ApiImportDefinition, ImportRegistry } from '../imports/registry';
import { ClassesController } from './classes.controller';
import { ClassesRepository } from './classes.repository';
import { ClassesService } from './classes.service';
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
    StudentsRepository,
    StudentsService,
    StudentImportDef,
    PurgeRepository,
    PurgeJob,
  ],
  exports: [ClassesService, StudentsService, StudentImportDef],
})
export class StudentsModule implements OnModuleInit {
  constructor(
    private readonly registry: ImportRegistry,
    private readonly studentImportDef: StudentImportDef,
  ) {}

  onModuleInit(): void {
    this.registry.register(this.studentImportDef as unknown as ApiImportDefinition<unknown>);
  }
}
