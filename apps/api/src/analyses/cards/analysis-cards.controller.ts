import { Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import type { AnalysisCardDataset, CardSnapshotResponse } from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../../access/decorators';
import type { OwnerScope } from '../../access/scope';
import { AnalysisCardsService } from './analysis-cards.service';

@AdviserScoped()
@Controller('analyses/cards')
export class AnalysisCardsController {
  constructor(private readonly cards: AnalysisCardsService) {}

  /** Current year only: the guard rejects past-year writes (no @AllowPreviousYear). */
  @Post('compute')
  @HttpCode(HttpStatus.OK)
  compute(@Scope() scope: OwnerScope): Promise<CardSnapshotResponse> {
    return this.cards.compute(scope);
  }

  @Get()
  @AllowPreviousYear()
  get(@Scope() scope: OwnerScope): Promise<CardSnapshotResponse> {
    return this.cards.get(scope);
  }

  @Get('casework-summary')
  @AllowPreviousYear()
  caseworkSummary(@Scope() scope: OwnerScope): Promise<AnalysisCardDataset> {
    return this.cards.caseworkSummary(scope);
  }
}
