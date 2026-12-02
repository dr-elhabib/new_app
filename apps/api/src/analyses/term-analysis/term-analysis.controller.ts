import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import {
  type GroupView,
  type InterviewView,
  type TermAnalysisGroupInput,
  termAnalysisGroupSchema,
  type TermAnalysisInterviewInput,
  termAnalysisInterviewSchema,
  type TermAnalysisQuery,
  termAnalysisQuerySchema,
  type TermAnalysisResponse,
  type TermAnalysisSaveInput,
  termAnalysisSaveSchema,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../../access/decorators';
import type { OwnerScope } from '../../access/scope';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { TermAnalysisActionsService } from './term-analysis-actions.service';
import { TermAnalysisSaveService } from './term-analysis-save.service';
import { TermAnalysisService } from './term-analysis.service';

@AdviserScoped()
@Controller('analyses/term-analysis')
export class TermAnalysisController {
  constructor(
    private readonly termAnalysis: TermAnalysisService,
    private readonly saver: TermAnalysisSaveService,
    private readonly actions: TermAnalysisActionsService,
  ) {}

  @Get()
  @AllowPreviousYear()
  async get(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(termAnalysisQuerySchema)) query: TermAnalysisQuery,
  ): Promise<TermAnalysisResponse> {
    return (await this.termAnalysis.compute(scope, query.term)).response;
  }

  @Post('save')
  @HttpCode(HttpStatus.CREATED)
  save(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(termAnalysisSaveSchema)) body: TermAnalysisSaveInput,
  ): Promise<{ savedAt: string }> {
    return this.saver.save(scope, body.term);
  }

  @Post('groups')
  @HttpCode(HttpStatus.CREATED)
  acceptGroup(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(termAnalysisGroupSchema)) body: TermAnalysisGroupInput,
  ): Promise<GroupView> {
    return this.actions.acceptGroup(scope, body.term, body.ruleId);
  }

  @Post('interviews')
  @HttpCode(HttpStatus.CREATED)
  planInterview(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(termAnalysisInterviewSchema)) body: TermAnalysisInterviewInput,
  ): Promise<InterviewView> {
    return this.actions.planInterview(scope, body.term, body.ruleId, body.studentId);
  }
}
