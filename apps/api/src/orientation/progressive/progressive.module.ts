import { Module } from '@nestjs/common';
import { AnalysesModule } from '../../analyses/analyses.module';
import { CaseworkModule } from '../../casework/casework.module';
import { ProfileModule } from '../../profile/profile.module';
import { TypstModule } from '../../typst/typst.module';
import { ProgressiveActionsService } from './progressive-actions.service';
import { ProgressiveDocumentsService } from './progressive-documents.service';
import { ProgressiveDraftService } from './progressive-draft.service';
import { ProgressiveHandledService } from './progressive-handled.service';
import { ProgressiveInputsService } from './progressive-inputs.service';
import { ProgressiveController } from './progressive.controller';
import { ProgressiveRepository } from './progressive.repository';
import { ProgressiveService } from './progressive.service';

@Module({
  imports: [AnalysesModule, CaseworkModule, ProfileModule, TypstModule],
  controllers: [ProgressiveController],
  providers: [
    ProgressiveRepository,
    ProgressiveHandledService,
    ProgressiveInputsService,
    ProgressiveService,
    ProgressiveDraftService,
    ProgressiveActionsService,
    ProgressiveDocumentsService,
  ],
  exports: [ProgressiveRepository],
})
export class ProgressiveOrientationModule {}
