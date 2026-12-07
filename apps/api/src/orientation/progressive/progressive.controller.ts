import {
  Body,
  Controller,
  Get,
  HttpStatus,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import {
  type GroupView,
  type InterviewView,
  progressiveFinalizeSchema,
  type ProgressiveFinalizeInput,
  progressiveFollowUpSchema,
  type ProgressiveFollowUpInput,
  progressiveGenerateSchema,
  type ProgressiveGenerateInput,
  progressiveGroupSchema,
  type ProgressiveGroupInput,
  progressiveInterviewSchema,
  type ProgressiveInterviewInput,
  progressiveNoteUpsertSchema,
  type ProgressiveNoteUpsertInput,
  type ProgressiveNoteView,
  progressiveReopenSchema,
  type ProgressiveReopenInput,
  progressiveStationQuerySchema,
  type ProgressiveStationQuery,
  type ProgressiveWorkspaceResponse,
} from '@oriachad/shared';
import type { Response } from 'express';
import { AdviserScoped, AllowPreviousYear, Scope } from '../../access/decorators';
import type { OwnerScope } from '../../access/scope';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { ProgressiveActionsService } from './progressive-actions.service';
import {
  type ProgressiveCardsData,
  ProgressiveDocumentsService,
  type ProgressiveMinutesView,
} from './progressive-documents.service';
import { ProgressiveDraftService } from './progressive-draft.service';
import { ProgressiveService } from './progressive.service';

@AdviserScoped()
@Controller('orientation/progressive')
export class ProgressiveController {
  constructor(
    private readonly workspace: ProgressiveService,
    private readonly draft: ProgressiveDraftService,
    private readonly actions: ProgressiveActionsService,
    private readonly documents: ProgressiveDocumentsService,
  ) {}

  @Get()
  @AllowPreviousYear()
  getWorkspace(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(progressiveStationQuerySchema)) query: ProgressiveStationQuery,
  ): Promise<ProgressiveWorkspaceResponse> {
    return this.workspace.getWorkspace(scope, query.station);
  }

  @Get('minutes')
  @AllowPreviousYear()
  async downloadMinutes(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(progressiveStationQuerySchema)) query: ProgressiveStationQuery,
    @Res() res: Response,
  ): Promise<void> {
    const { bytes, filename } = await this.documents.minutesPdf(scope, query.station);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(bytes);
  }

  @Get('minutes/data')
  @AllowPreviousYear()
  getMinutesData(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(progressiveStationQuerySchema)) query: ProgressiveStationQuery,
  ): Promise<{ minutes: ProgressiveMinutesView }> {
    return this.documents.getMinutesData(scope, query.station);
  }

  @Get('cards')
  @AllowPreviousYear()
  async downloadCards(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(progressiveStationQuerySchema)) query: ProgressiveStationQuery,
    @Query('classId', ParseIntPipe) classId: number,
    @Res() res: Response,
  ): Promise<void> {
    const { bytes, filename } = await this.documents.cardsPdf(scope, query.station, classId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(bytes);
  }

  @Get('cards/data')
  @AllowPreviousYear()
  getCardsData(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(progressiveStationQuerySchema)) query: ProgressiveStationQuery,
    @Query('classId', ParseIntPipe) classId: number,
  ): Promise<ProgressiveCardsData> {
    return this.documents.getCardsData(scope, query.station, classId);
  }

  @Post('generate')
  generate(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(progressiveGenerateSchema)) body: ProgressiveGenerateInput,
  ): Promise<ProgressiveWorkspaceResponse> {
    return this.workspace.generate(scope, body);
  }

  @Put('notes')
  upsertNote(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(progressiveNoteUpsertSchema)) body: ProgressiveNoteUpsertInput,
  ): Promise<{ version: number; notes: ProgressiveNoteView[] }> {
    return this.draft.upsertNote(scope, body);
  }

  @Post('finalize')
  finalize(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(progressiveFinalizeSchema)) body: ProgressiveFinalizeInput,
  ): Promise<ProgressiveWorkspaceResponse> {
    return this.draft.finalize(scope, body);
  }

  @Post('reopen')
  reopen(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(progressiveReopenSchema)) body: ProgressiveReopenInput,
  ): Promise<ProgressiveWorkspaceResponse> {
    return this.draft.reopen(scope, body);
  }

  @Post('groups')
  acceptGroup(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(progressiveGroupSchema)) body: ProgressiveGroupInput,
  ): Promise<GroupView> {
    return this.actions.acceptGroup(scope, body);
  }

  @Post('interviews')
  async planInterview(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(progressiveInterviewSchema)) body: ProgressiveInterviewInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<InterviewView> {
    const { view, created } = await this.actions.planInterview(scope, body);
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return view;
  }

  @Post('follow-ups')
  openFollowUp(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(progressiveFollowUpSchema)) body: ProgressiveFollowUpInput,
  ): ReturnType<ProgressiveActionsService['openFollowUp']> {
    return this.actions.openFollowUp(scope, body);
  }
}
