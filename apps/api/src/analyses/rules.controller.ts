import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type AnalysisRuleInput,
  analysisRuleInputSchema,
  type AnalysisRuleView,
  type AuthPrincipal,
  UserRole,
} from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { RulesService } from './rules.service';

@Controller('admin/analysis-rules')
@Roles(UserRole.ADMIN)
export class RulesController {
  constructor(private readonly rules: RulesService) {}

  @Get()
  list(
    @Query('analysis') analysis?: string,
    @Query('diagnosisId') diagnosisId?: string,
    @Query('target') target?: string,
    @Query('q') q?: string,
  ): Promise<AnalysisRuleView[]> {
    return this.rules.list({
      analysis,
      diagnosisId: diagnosisId ? Number(diagnosisId) : undefined,
      target,
      q,
    });
  }

  /** Subjects the condition editor offers. */
  @Get('subjects')
  async subjects(): Promise<Array<{ code: string; nameAr: string }>> {
    const names = await this.rules.subjectNamesAr();
    return Object.entries(names).map(([code, nameAr]) => ({ code, nameAr }));
  }

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  preview(
    @Body(new ZodValidationPipe(analysisRuleInputSchema)) body: AnalysisRuleInput,
  ): Promise<{ textAr: string }> {
    return this.rules.preview(body);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(analysisRuleInputSchema)) body: AnalysisRuleInput,
  ): Promise<AnalysisRuleView> {
    return this.rules.create(body, user.userId);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(analysisRuleInputSchema)) body: AnalysisRuleInput,
  ): Promise<AnalysisRuleView> {
    return this.rules.update(id, body, user.userId);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.NO_CONTENT)
  archive(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthPrincipal): Promise<void> {
    return this.rules.archive(id, user.userId);
  }
}
