import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import {
  type FollowUpRow,
  type GroupView,
  type InterviewView,
  type TermAnalysisFollowUpInput,
  termAnalysisFollowUpSchema,
  type TermAnalysisGroupInput,
  termAnalysisGroupSchema,
  type TermAnalysisInterviewInput,
  termAnalysisInterviewSchema,
  type TermAnalysisQuery,
  termAnalysisQuerySchema,
  type TermAnalysisReportView,
  type TermAnalysisResponse,
  type TermAnalysisSaveInput,
  termAnalysisSaveSchema,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../../access/decorators';
import type { OwnerScope } from '../../access/scope';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { TermAnalysisActionsService } from './term-analysis-actions.service';
import { TermAnalysisExportService } from './term-analysis-export.service';
import { TermAnalysisSaveService } from './term-analysis-save.service';
import { TermAnalysisService } from './term-analysis.service';

@AdviserScoped()
@Controller('analyses/term-analysis')
export class TermAnalysisController {
  constructor(
    private readonly termAnalysis: TermAnalysisService,
    private readonly saver: TermAnalysisSaveService,
    private readonly actions: TermAnalysisActionsService,
    private readonly exporter: TermAnalysisExportService,
  ) {}

  @Get()
  @AllowPreviousYear()
  async get(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(termAnalysisQuerySchema)) query: TermAnalysisQuery,
  ): Promise<TermAnalysisResponse> {
    const shouldRun = query.run !== 'false' && query.run !== '0';
    return (await this.termAnalysis.compute(scope, query.term, shouldRun)).response;
  }

  @Get('report')
  @AllowPreviousYear()
  getReport(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(termAnalysisQuerySchema)) query: TermAnalysisQuery,
  ): Promise<TermAnalysisReportView> {
    return this.termAnalysis.getReport(scope, query.term);
  }

  @Get('export.xlsx')
  @AllowPreviousYear()
  async exportXlsx(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(termAnalysisQuerySchema)) query: TermAnalysisQuery,
    @Res() res: Response,
  ): Promise<void> {
    const buffer = await this.exporter.exportXlsx(scope, query.term);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="term-analysis-${query.term}.xlsx"`);
    res.send(buffer);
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

  /** 201 when new, 200 with the first interview on a repeat of `clientSubmissionId`. */
  @Post('interviews')
  async planInterview(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(termAnalysisInterviewSchema)) body: TermAnalysisInterviewInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<InterviewView> {
    const { view, created } = await this.actions.planInterview(scope, body);
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return view;
  }

  /** 201 when new, 200 with the existing open follow-up for the same student & diagnosis. */
  @Post('follow-ups')
  async createFollowUp(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(termAnalysisFollowUpSchema)) body: TermAnalysisFollowUpInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<FollowUpRow> {
    const { view, created } = await this.actions.createFollowUp(scope, body);
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return view;
  }
}
