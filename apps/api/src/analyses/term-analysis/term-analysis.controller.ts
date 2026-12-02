import { Controller, Get, Query } from '@nestjs/common';
import { type TermAnalysisQuery, termAnalysisQuerySchema, type TermAnalysisResponse } from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../../access/decorators';
import type { OwnerScope } from '../../access/scope';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { TermAnalysisService } from './term-analysis.service';

@AdviserScoped()
@Controller('analyses/term-analysis')
export class TermAnalysisController {
  constructor(private readonly termAnalysis: TermAnalysisService) {}

  @Get()
  @AllowPreviousYear()
  async get(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(termAnalysisQuerySchema)) query: TermAnalysisQuery,
  ): Promise<TermAnalysisResponse> {
    return (await this.termAnalysis.compute(scope, query.term)).response;
  }
}
