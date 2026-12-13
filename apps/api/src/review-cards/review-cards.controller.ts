import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  type ApproveAllReviewCardsInput,
  approveAllReviewCardsSchema,
  type AvailabilityPresetView,
  type BatchGenerationResultView,
  type CreateAvailabilityPresetInput,
  createAvailabilityPresetSchema,
  type GenerateBatchReviewCardsInput,
  generateBatchReviewCardsSchema,
  type GenerateReviewCardInput,
  generateReviewCardSchema,
  type ImpactQueryInput,
  impactQuerySchema,
  type ListReviewCardsQueryInput,
  listReviewCardsQuerySchema,
  type PrintTermReviewCardsQueryInput,
  printTermReviewCardsQuerySchema,
  type ReadinessQueryInput,
  readinessQuerySchema,
  type ReviewCardImpactView,
  type ReviewCardReadinessView,
  type ReviewCardSettings,
  type ReviewCardSummaryView,
  type ReviewCardView,
  type UpdateReviewCardSettingsInput,
  updateReviewCardSettingsSchema,
  type UpdateReviewCardSlotsInput,
  updateReviewCardSlotsSchema,
  type UpdateReviewCardStatusInput,
  updateReviewCardStatusSchema,
} from '@oriachad/shared';
import { AdviserScoped, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ReviewCardsService } from './review-cards.service';
import { ReviewCardsSettingsService } from './review-cards-settings.service';

@AdviserScoped()
@Controller('review-cards')
export class ReviewCardsController {
  constructor(
    private readonly settingsService: ReviewCardsSettingsService,
    private readonly service: ReviewCardsService,
  ) {}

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
    @Query(new ZodValidationPipe(readinessQuerySchema)) query: ReadinessQueryInput,
  ): Promise<ReviewCardReadinessView> {
    return this.settingsService.checkReadiness(scope, query.targetTerm, query.referenceTerm);
  }

  @Get('impact')
  getImpact(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(impactQuerySchema)) query: ImpactQueryInput,
  ): Promise<ReviewCardImpactView> {
    return this.service.getImpact(scope, query.targetTerm);
  }

  @Post('generate')
  @HttpCode(HttpStatus.CREATED)
  generateSingle(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(generateReviewCardSchema)) body: GenerateReviewCardInput,
  ): Promise<ReviewCardView> {
    return this.service.generateSingle(scope, body);
  }

  @Post('generate-batch')
  @HttpCode(HttpStatus.CREATED)
  generateBatch(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(generateBatchReviewCardsSchema))
    body: GenerateBatchReviewCardsInput,
  ): Promise<BatchGenerationResultView> {
    return this.service.generateBatch(scope, body);
  }

  @Get()
  listCards(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(listReviewCardsQuerySchema)) query: ListReviewCardsQueryInput,
  ): Promise<ReviewCardSummaryView[]> {
    return this.service.listCards(scope, query);
  }

  @Post('approve-all')
  @HttpCode(HttpStatus.OK)
  approveAll(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(approveAllReviewCardsSchema)) body: ApproveAllReviewCardsInput,
  ): Promise<{ updatedCount: number }> {
    return this.service.approveAll(scope, body.targetTerm);
  }

  @Get('print-term/pdf')
  async downloadTermPdf(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(printTermReviewCardsQuerySchema))
    query: PrintTermReviewCardsQueryInput,
    @Res() res: Response,
  ): Promise<void> {
    const pdf = await this.service.renderTermPdf(scope, query.targetTerm);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="review-cards-${query.targetTerm}.pdf"`,
    );
    res.send(pdf);
  }

  @Get('batches/:batchId/pdf')
  async downloadBatchPdf(
    @Scope() scope: OwnerScope,
    @Param('batchId', ParseIntPipe) batchId: number,
    @Res() res: Response,
  ): Promise<void> {
    const pdf = await this.service.renderBatchPdf(scope, batchId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="review-cards-batch-${batchId}.pdf"`);
    res.send(pdf);
  }

  @Get(':id/pdf')
  async downloadCardPdf(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ): Promise<void> {
    const pdf = await this.service.renderCardPdf(scope, id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="review-card-${id}.pdf"`);
    res.send(pdf);
  }

  @Get(':id')
  getCard(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ReviewCardView> {
    return this.service.getCard(scope, id);
  }

  @Put(':id/slots')
  updateSlots(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateReviewCardSlotsSchema)) body: UpdateReviewCardSlotsInput,
  ): Promise<ReviewCardView> {
    return this.service.updateSlots(scope, id, body);
  }

  @Patch(':id/status')
  updateStatus(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateReviewCardStatusSchema))
    body: UpdateReviewCardStatusInput,
  ): Promise<ReviewCardView> {
    return this.service.updateStatus(scope, id, body.status);
  }
}
