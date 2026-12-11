import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type AvailabilityPresetView,
  type CreateAvailabilityPresetInput,
  createAvailabilityPresetSchema,
  type ReviewCardReadinessView,
  type ReviewCardSettings,
  Term,
  type UpdateReviewCardSettingsInput,
  updateReviewCardSettingsSchema,
} from '@oriachad/shared';
import { AdviserScoped, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ReviewCardsSettingsService } from './review-cards-settings.service';

@AdviserScoped()
@Controller('review-cards')
export class ReviewCardsController {
  constructor(private readonly settingsService: ReviewCardsSettingsService) {}

  @Get('settings')
  getSettings(@Scope() scope: OwnerScope): Promise<ReviewCardSettings> {
    return this.settingsService.getSettings(scope);
  }

  @Put('settings')
  updateSettings(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(updateReviewCardSettingsSchema))
    body: UpdateReviewCardSettingsInput,
  ): Promise<ReviewCardSettings> {
    return this.settingsService.updateSettings(scope, body);
  }

  @Get('presets')
  listPresets(@Scope() scope: OwnerScope): Promise<AvailabilityPresetView[]> {
    return this.settingsService.listPresets(scope);
  }

  @Post('presets')
  createPreset(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(createAvailabilityPresetSchema))
    body: CreateAvailabilityPresetInput,
  ): Promise<AvailabilityPresetView> {
    return this.settingsService.createPreset(scope, body);
  }

  @Delete('presets/:id')
  deletePreset(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ deleted: true }> {
    return this.settingsService.deletePreset(scope, id);
  }

  @Get('readiness')
  checkReadiness(
    @Scope() scope: OwnerScope,
    @Query('targetTerm') targetTerm: Term = Term.T2,
    @Query('referenceTerm') referenceTerm?: Term,
  ): Promise<ReviewCardReadinessView> {
    return this.settingsService.checkReadiness(scope, targetTerm, referenceTerm);
  }
}
