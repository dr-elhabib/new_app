import { Module, type OnModuleInit } from '@nestjs/common';
import { ImportsModule } from '../imports/imports.module';
import { type ApiImportDefinition, ImportRegistry } from '../imports/registry';
import { ProfessorImportDef } from './professor-import.def';
import { ProfessorsController } from './professors.controller';
import { ProfessorsRepository } from './professors.repository';
import { ProfessorsService } from './professors.service';

@Module({
  imports: [ImportsModule],
  controllers: [ProfessorsController],
  providers: [ProfessorsRepository, ProfessorsService, ProfessorImportDef],
  exports: [ProfessorsService, ProfessorImportDef],
})
export class ProfessorsModule implements OnModuleInit {
  constructor(
    private readonly registry: ImportRegistry,
    private readonly professorImportDef: ProfessorImportDef,
  ) {}

  onModuleInit(): void {
    this.registry.register(this.professorImportDef as unknown as ApiImportDefinition<unknown>);
  }
}
