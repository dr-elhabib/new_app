import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Put, Query, Res } from '@nestjs/common';
import {
  type GroupView,
  type InterviewView,
  type PreOrientationFinalizeInput,
  preOrientationFinalizeSchema,
  type PreOrientationGenerateInput,
  preOrientationGenerateSchema,
  type PreOrientationGroupInput,
  preOrientationGroupSchema,
  type PreOrientationInterviewInput,
  preOrientationInterviewSchema,
  type PreOrientationOverrideDeleteQuery,
  preOrientationOverrideDeleteQuerySchema,
  type PreOrientationOverrideUpsertInput,
  preOrientationOverrideUpsertSchema,
  type PreOrientationOverridesResponse,
  type PreOrientationReopenInput,
  preOrientationReopenSchema,
  type PreOrientationSettingsUpsertInput,
  preOrientationSettingsUpsertSchema,
  type PreOrientationSettingsView,
  type PreOrientationStationQuery,
  preOrientationStationQuerySchema,
  type PreOrientationWorkspaceResponse,
} from '@oriachad/shared';
import type { Response } from 'express';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PreOrientationActionsService } from './pre-orientation-actions.service';
import { PreOrientationDraftService } from './pre-orientation-draft.service';
import { PreOrientationMinutesService, type PreOrientationMinutesView } from './pre-orientation-minutes.service';
import { PreOrientationService } from './pre-orientation.service';

@AdviserScoped()
@Controller('orientation/pre')
export class PreOrientationController {
  constructor(
    private readonly workspace: PreOrientationService,
    private readonly drafts: PreOrientationDraftService,
    private readonly minutes: PreOrientationMinutesService,
    private readonly actions: PreOrientationActionsService,
  ) {}

  @Get()
  @AllowPreviousYear()
  get(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(preOrientationStationQuerySchema)) query: PreOrientationStationQuery,
  ): Promise<PreOrientationWorkspaceResponse> {
    return this.workspace.getWorkspace(scope, query.station);
  }

  /** The official minutes (PDF) of the station's latest finalized copy; 409 when never finalized. */
  @Get('minutes')
  @AllowPreviousYear()
  async downloadMinutes(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(preOrientationStationQuerySchema)) query: PreOrientationStationQuery,
    @Res() res: Response,
  ): Promise<void> {
    const { bytes, filename } = await this.minutes.pdf(scope, query.station);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(bytes);
  }

  /** The official minutes data for Document Studio; 409 when never finalized. */
  @Get('minutes/data')
  @AllowPreviousYear()
  getMinutesData(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(preOrientationStationQuerySchema)) query: PreOrientationStationQuery,
  ): Promise<{ minutes: PreOrientationMinutesView }> {
    return this.minutes.getData(scope, query.station);
  }

  @Put('settings')
  saveSettings(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(preOrientationSettingsUpsertSchema)) body: PreOrientationSettingsUpsertInput,
  ): Promise<PreOrientationSettingsView> {
    return this.workspace.saveSettings(scope, body);
  }

  @Post('generate')
  @HttpCode(HttpStatus.OK)
  generate(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(preOrientationGenerateSchema)) body: PreOrientationGenerateInput,
  ): Promise<PreOrientationWorkspaceResponse> {
    return this.workspace.generate(scope, body);
  }

  @Put('overrides')
  upsertOverride(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(preOrientationOverrideUpsertSchema)) body: PreOrientationOverrideUpsertInput,
  ): Promise<PreOrientationOverridesResponse> {
    return this.drafts.upsertOverride(scope, body);
  }

  @Delete('overrides/:overrideId')
  deleteOverride(
    @Scope() scope: OwnerScope,
    @Param('overrideId', ParseIntPipe) overrideId: number,
    @Query(new ZodValidationPipe(preOrientationOverrideDeleteQuerySchema)) query: PreOrientationOverrideDeleteQuery,
  ): Promise<PreOrientationOverridesResponse> {
    return this.drafts.deleteOverride(scope, overrideId, query.version);
  }

  @Post('finalize')
  @HttpCode(HttpStatus.OK)
  finalize(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(preOrientationFinalizeSchema)) body: PreOrientationFinalizeInput,
  ): Promise<PreOrientationWorkspaceResponse> {
    return this.drafts.finalize(scope, body);
  }

  @Post('reopen')
  @HttpCode(HttpStatus.OK)
  reopen(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(preOrientationReopenSchema)) body: PreOrientationReopenInput,
  ): Promise<PreOrientationWorkspaceResponse> {
    return this.drafts.reopen(scope, body);
  }

  /** A proposed group of the latest finalized copy, created (or completed) once per rule. */
  @Post('groups')
  @HttpCode(HttpStatus.CREATED)
  acceptGroup(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(preOrientationGroupSchema)) body: PreOrientationGroupInput,
  ): Promise<GroupView> {
    return this.actions.acceptGroup(scope, body.station, body.ruleId);
  }

  /** 201 when new, 200 with the first interview on a repeat of `clientSubmissionId`. */
  @Post('interviews')
  async planInterview(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(preOrientationInterviewSchema)) body: PreOrientationInterviewInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<InterviewView> {
    const { view, created } = await this.actions.planInterview(scope, body);
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return view;
  }
}
