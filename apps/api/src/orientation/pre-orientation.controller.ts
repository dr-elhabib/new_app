import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import {
  type PreOrientationFinalizeInput,
  preOrientationFinalizeSchema,
  type PreOrientationGenerateInput,
  preOrientationGenerateSchema,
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
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PreOrientationDraftService } from './pre-orientation-draft.service';
import { PreOrientationService } from './pre-orientation.service';

@AdviserScoped()
@Controller('orientation/pre')
export class PreOrientationController {
  constructor(
    private readonly workspace: PreOrientationService,
    private readonly drafts: PreOrientationDraftService,
  ) {}

  @Get()
  @AllowPreviousYear()
  get(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(preOrientationStationQuerySchema)) query: PreOrientationStationQuery,
  ): Promise<PreOrientationWorkspaceResponse> {
    return this.workspace.getWorkspace(scope, query.station);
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
}
