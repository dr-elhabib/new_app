import { Module, type OnModuleInit } from '@nestjs/common';
import { ImportsModule } from '../imports/imports.module';
import { type ApiImportDefinition, ImportRegistry } from '../imports/registry';
import { DesiresImportDef } from './desires-import.def';
import { DesiresController } from './desires.controller';
import { DesiresRepository } from './desires.repository';
import { DesiresService } from './desires.service';
import { OrientationAdminController } from './orientation-admin.controller';
import { OrientationAdminRepository } from './orientation-admin.repository';
import { OrientationAdminService } from './orientation-admin.service';

@Module({
  imports: [ImportsModule],
  controllers: [OrientationAdminController, DesiresController],
  providers: [
    OrientationAdminRepository,
    OrientationAdminService,
    DesiresRepository,
    DesiresService,
    DesiresImportDef,
  ],
  exports: [
    OrientationAdminRepository,
    OrientationAdminService,
    DesiresRepository,
    DesiresService,
  ],
})
export class OrientationModule implements OnModuleInit {
  constructor(
    private readonly registry: ImportRegistry,
    private readonly desiresImportDef: DesiresImportDef,
  ) {}

  onModuleInit(): void {
    this.registry.register(
      this.desiresImportDef as unknown as ApiImportDefinition<unknown, unknown>,
    );
  }
}
