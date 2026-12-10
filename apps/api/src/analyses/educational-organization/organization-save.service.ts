import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  AppError,
  ErrorCode,
  type OrganizationStation,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { AppEvents } from '../../common/events.service';
import { DomainEvent } from '../../common/events.types';
import { UnitOfWork } from '../../db/unit-of-work';
import { AnalysisCompletionsRepository } from '../analysis-completions.repository';
import { AnalysisCardsService } from '../cards/analysis-cards.service';
import { OrganizationRepository } from './organization.repository';
import { OrganizationService } from './organization.service';

@Injectable()
export class OrganizationSaveService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: OrganizationRepository,
    private readonly org: OrganizationService,
    private readonly completions: AnalysisCompletionsRepository,
    private readonly cards: AnalysisCardsService,
    private readonly events: AppEvents,
  ) {}

  async save(scope: OwnerScope, station: OrganizationStation): Promise<{ savedAt: string }> {
    if (scope.readOnly) {
      throw new AppError(ErrorCode.FORBIDDEN, { details: { reason: 'PAST_YEAR_READ_ONLY' } });
    }

    const { response, resolved } = await this.org.compute(scope, station, true);
    const blocked = response.readiness.some((r) => r.level === 'BLOCKING');
    if (!response.result || !response.input || blocked) {
      throw new AppError(ErrorCode.CONFLICT, { details: { reason: 'READINESS_BLOCKED' } });
    }

    const savedAt = new Date();
    const inputsVersion = await this.repo.inputsVersion(this.repo.executor, scope);

    await this.uow.execute(async (tx) => {
      await this.repo.saveSnapshot(tx, scope, station, savedAt, inputsVersion, {
        result: response.result!,
        resolved,
        settings: response.input!.settings,
      });
      await this.completions.upsertCompletion(
        tx,
        scope,
        AnalysisCode.EDUCATIONAL_ORGANIZATION,
        null,
      );
    });

    await this.cards.compute(scope);
    await this.events.emitDomain(DomainEvent.ANALYSIS_SAVED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      analysisCode: AnalysisCode.EDUCATIONAL_ORGANIZATION,
      term: null,
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/analyses/educational-organization',
    });

    return { savedAt: savedAt.toISOString() };
  }
}
