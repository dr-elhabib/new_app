import { Module, type OnModuleInit } from '@nestjs/common';
import { ImportsModule } from '../imports/imports.module';
import { JobsModule } from '../jobs/jobs.module';
import { type ApiImportDefinition, ImportRegistry } from '../imports/registry';
import { ClassesController } from './classes.controller';
import { ClassesService } from './classes.service';
import { PurgeJob } from './purge.job';
import { StudentImportDef } from './student-import.def';
import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';

@Module({
  imports: [ImportsModule, JobsModule],
  controllers: [ClassesController, StudentsController],
  providers: [ClassesService, StudentsService, StudentImportDef, PurgeJob],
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
