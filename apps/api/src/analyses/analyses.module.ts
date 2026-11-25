import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { CaseworkModule } from '../casework/casework.module';
import { AnalysisCardsController } from './cards/analysis-cards.controller';
import { AnalysisCardsRepository } from './cards/analysis-cards.repository';
import { AnalysisCardsService } from './cards/analysis-cards.service';
import { PastSchoolingController } from './past-schooling/past-schooling.controller';
import { PastSchoolingRepository } from './past-schooling/past-schooling.repository';
import { PastSchoolingService } from './past-schooling/past-schooling.service';
import { RulesController } from './rules.controller';
import { RulesRepository } from './rules.repository';
import { RulesService } from './rules.service';

@Module({
  imports: [AccessModule, CaseworkModule],
  controllers: [RulesController, PastSchoolingController, AnalysisCardsController],
  providers: [
    RulesRepository,
    RulesService,
    PastSchoolingRepository,
    PastSchoolingService,
    AnalysisCardsRepository,
    AnalysisCardsService,
  ],
  exports: [RulesService],
})
export class AnalysesModule {}
