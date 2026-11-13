import { Module, type OnModuleInit } from '@nestjs/common';
import { ImportsModule } from '../imports/imports.module';
import { type ApiImportDefinition, ImportRegistry } from '../imports/registry';
import { RunsModule } from '../runs/runs.module';
import { StudentsModule } from '../students/students.module';
import { GradeImportDef } from './grade-import.def';
import { GradesController } from './grades.controller';
import { GradesService } from './grades.service';
import { LockService } from './lock.service';
import { MatchingService } from './matching.service';

@Module({
  imports: [ImportsModule, StudentsModule, RunsModule],
  controllers: [GradesController],
  providers: [GradesService, LockService, MatchingService, GradeImportDef],
  exports: [GradesService, LockService, MatchingService, GradeImportDef],
})
export class GradesModule implements OnModuleInit {
  constructor(
    private readonly registry: ImportRegistry,
    private readonly gradeImportDef: GradeImportDef,
  ) {}

  onModuleInit(): void {
    this.registry.register(this.gradeImportDef as unknown as ApiImportDefinition<unknown, unknown>);
  }
}
