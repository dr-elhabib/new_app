import { Module, type OnModuleInit } from '@nestjs/common';
import { parseStepTarget } from '@oriachad/shared';
import { AccessModule } from '../access/access.module';
import { CaseworkModule } from '../casework/casework.module';
import { StepCheckRegistry } from '../common/step-check-registry';
import { AnalysisCompletionsRepository } from './analysis-completions.repository';
import { AnalysisCardsController } from './cards/analysis-cards.controller';
import { AnalysisCardsRepository } from './cards/analysis-cards.repository';
import { AnalysisCardsService } from './cards/analysis-cards.service';
import { PastSchoolingController } from './past-schooling/past-schooling.controller';
import { PastSchoolingRepository } from './past-schooling/past-schooling.repository';
import { PastSchoolingService } from './past-schooling/past-schooling.service';
import { RulesController } from './rules.controller';
import { RulesRepository } from './rules.repository';
import { RulesService } from './rules.service';
import { TermAnalysisController } from './term-analysis/term-analysis.controller';
import { TermAnalysisActionsService } from './term-analysis/term-analysis-actions.service';
import { TermAnalysisExportService } from './term-analysis/term-analysis-export.service';
import { TermAnalysisSaveService } from './term-analysis/term-analysis-save.service';
import { TermAnalysisRepository } from './term-analysis/term-analysis.repository';
import { TermAnalysisService } from './term-analysis/term-analysis.service';

@Module({
  imports: [AccessModule, CaseworkModule],
  controllers: [RulesController, PastSchoolingController, AnalysisCardsController, TermAnalysisController],
  providers: [
    AnalysisCompletionsRepository,
    RulesRepository,
    RulesService,
    PastSchoolingRepository,
    PastSchoolingService,
    AnalysisCardsRepository,
    AnalysisCardsService,
    TermAnalysisRepository,
    TermAnalysisService,
    TermAnalysisSaveService,
    TermAnalysisActionsService,
    TermAnalysisExportService,
  ],
  exports: [RulesService, AnalysisCompletionsRepository, AnalysisCardsService],
})
export class AnalysesModule implements OnModuleInit {
  constructor(
    private readonly stepChecks: StepCheckRegistry,
    private readonly completionsRepo: AnalysisCompletionsRepository,
  ) {}

  onModuleInit(): void {
    this.stepChecks.registerKind('OPEN_ANALYSIS', async (scope, { target }) => {
      const parsed = parseStepTarget('OPEN_ANALYSIS', target);
      if (!parsed || parsed.kind !== 'OPEN_ANALYSIS') return false;
      return this.completionsRepo.isCompleted(
        this.completionsRepo.executor,
        scope,
        parsed.analysis,
        parsed.term,
      );
    });
  }
}
