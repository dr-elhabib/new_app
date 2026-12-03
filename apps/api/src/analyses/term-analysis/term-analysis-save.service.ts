import { Injectable } from '@nestjs/common';
import { AnalysisCode, AppError, ErrorCode, readinessBlocks, type TermKey } from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { AppEvents } from '../../common/events.service';
import { DomainEvent } from '../../common/events.types';
import { UnitOfWork } from '../../db/unit-of-work';
import { AnalysisCompletionsRepository } from '../analysis-completions.repository';
import { AnalysisCardsService } from '../cards/analysis-cards.service';
import { TermAnalysisRepository } from './term-analysis.repository';
import { TermAnalysisService } from './term-analysis.service';

/** "Save result" (task 3.4): a dated copy per term, refreshes the 6-scope cards, and completes the step. */
@Injectable()
export class TermAnalysisSaveService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: TermAnalysisRepository,
    private readonly termAnalysis: TermAnalysisService,
    private readonly completions: AnalysisCompletionsRepository,
    private readonly cards: AnalysisCardsService,
    private readonly events: AppEvents,
  ) {}

  async save(scope: OwnerScope, term: TermKey): Promise<{ savedAt: string }> {
    const { response, resolved } = await this.termAnalysis.compute(scope, term);
    if (!response.result || readinessBlocks(response.readiness)) throw new AppError(ErrorCode.CONFLICT);
    const result = response.result;
    const savedAt = new Date();
    const gradesVersion = await this.repo.gradesVersion(this.repo.executor, scope, term);
    await this.uow.execute(async (tx) => {
      await this.repo.saveSnapshot(tx, scope, term, { savedAt, gradesVersion, payload: { result, resolved } });
      // The annual view has no term in analysis_completions: it completes the term-less step.
      await this.completions.upsertCompletion(tx, scope, AnalysisCode.TERM_ANALYSIS, term === 'ANNUAL' ? null : term);
    });
    await this.cards.compute(scope);
    await this.events.emitDomain(DomainEvent.ANALYSIS_SAVED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      analysisCode: AnalysisCode.TERM_ANALYSIS,
      term: term === 'ANNUAL' ? null : term,
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/analyses',
    });
    return { savedAt: savedAt.toISOString() };
  }
}
