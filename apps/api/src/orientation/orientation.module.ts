import { Module, type OnModuleInit } from '@nestjs/common';
import { AnalysesModule } from '../analyses/analyses.module';
import { CaseworkModule } from '../casework/casework.module';
import { ImportsModule } from '../imports/imports.module';
import { ProfileModule } from '../profile/profile.module';
import { TypstModule } from '../typst/typst.module';
import { ImportRegistry } from '../imports/registry';
import { DesiresImportDef } from './desires-import.def';
import { DesiresController } from './desires.controller';
import { DesiresRepository } from './desires.repository';
import { DesiresService } from './desires.service';
import { OrientationAdminController } from './orientation-admin.controller';
import { OrientationAdminRepository } from './orientation-admin.repository';
import { OrientationAdminService } from './orientation-admin.service';
import { PreOrientationActionsService } from './pre-orientation-actions.service';
import { PreOrientationDraftService } from './pre-orientation-draft.service';
import { PreOrientationInputsService } from './pre-orientation-inputs.service';
import { PreOrientationMinutesService } from './pre-orientation-minutes.service';
import { PreOrientationController } from './pre-orientation.controller';
import { PreOrientationRepository } from './pre-orientation.repository';
import { PreOrientationService } from './pre-orientation.service';

@Module({
  imports: [ImportsModule, AnalysesModule, CaseworkModule, ProfileModule, TypstModule],
  controllers: [
    OrientationAdminController,
    DesiresController,
    PreOrientationController,
  ],
  providers: [
    OrientationAdminRepository,
    OrientationAdminService,
    DesiresRepository,
    DesiresService,
    DesiresImportDef,
    PreOrientationRepository,
    PreOrientationInputsService,
    PreOrientationService,
    PreOrientationDraftService,
    PreOrientationMinutesService,
    PreOrientationActionsService,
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
    this.registry.register(this.desiresImportDef);
  }
}
