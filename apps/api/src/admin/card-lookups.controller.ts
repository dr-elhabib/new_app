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
  type AudienceDto,
  createAudienceSchema,
  type CreateAudienceInput,
  createGeneralObjectiveSchema,
  type CreateGeneralObjectiveInput,
  createHumanToolSchema,
  type CreateHumanToolInput,
  createOfficialTextCategorySchema,
  type CreateOfficialTextCategoryInput,
  createOfficialTextSchema,
  type CreateOfficialTextInput,
  createSubObjectiveSchema,
  type CreateSubObjectiveInput,
  createTcCategorySchema,
  type CreateTcCategoryInput,
  type GeneralObjectiveDto,
  type HumanToolDto,
  type OfficialTextCategoryDto,
  type OfficialTextDto,
  type SubObjectiveDto,
  type TcCategoryDto,
  updateAudienceSchema,
  type UpdateAudienceInput,
  updateGeneralObjectiveSchema,
  type UpdateGeneralObjectiveInput,
  updateHumanToolSchema,
  type UpdateHumanToolInput,
  updateOfficialTextCategorySchema,
  type UpdateOfficialTextCategoryInput,
  updateOfficialTextSchema,
  type UpdateOfficialTextInput,
  updateSubObjectiveSchema,
  type UpdateSubObjectiveInput,
  updateTcCategorySchema,
  type UpdateTcCategoryInput,
  UserRole,
} from '@oriachad/shared';
import { Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CardLookupsService } from './card-lookups.service';

@Controller('admin')
@Roles(UserRole.ADMIN)
export class CardLookupsController {
  constructor(private readonly svc: CardLookupsService) {}

  // ── 1. TC Categories ────────────────────────────────────────────────

  @Get('tc-categories')
  @Roles(UserRole.ADMIN, UserRole.ADVISER)
  listTcCategories(@Query('q') q?: string): Promise<TcCategoryDto[]> {
    return this.svc.listTcCategories(q);
  }

  @Post('tc-categories')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  createTcCategory(
    @Body(new ZodValidationPipe(createTcCategorySchema)) body: CreateTcCategoryInput,
  ): Promise<TcCategoryDto> {
    return this.svc.createTcCategory(body);
  }

  @Put('tc-categories/:id')
  @Roles(UserRole.ADMIN)
  updateTcCategory(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateTcCategorySchema)) body: UpdateTcCategoryInput,
  ): Promise<TcCategoryDto> {
    return this.svc.updateTcCategory(id, body);
  }

  @Post('tc-categories/:id/archive')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  archiveTcCategory(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.svc.archiveTcCategory(id);
  }

  // ── 2. Audiences ────────────────────────────────────────────────────

  @Get('audiences')
  @Roles(UserRole.ADMIN, UserRole.ADVISER)
  listAudiences(@Query('q') q?: string): Promise<AudienceDto[]> {
    return this.svc.listAudiences(q);
  }

  @Post('audiences')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  createAudience(
    @Body(new ZodValidationPipe(createAudienceSchema)) body: CreateAudienceInput,
  ): Promise<AudienceDto> {
    return this.svc.createAudience(body);
  }

  @Put('audiences/:id')
  @Roles(UserRole.ADMIN)
  updateAudience(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateAudienceSchema)) body: UpdateAudienceInput,
  ): Promise<AudienceDto> {
    return this.svc.updateAudience(id, body);
  }

  @Post('audiences/:id/archive')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  archiveAudience(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.svc.archiveAudience(id);
  }

  // ── 3. General Objectives ───────────────────────────────────────────

  @Get('general-objectives')
  @Roles(UserRole.ADMIN, UserRole.ADVISER)
  listGeneralObjectives(@Query('q') q?: string): Promise<GeneralObjectiveDto[]> {
    return this.svc.listGeneralObjectives(q);
  }

  @Post('general-objectives')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  createGeneralObjective(
    @Body(new ZodValidationPipe(createGeneralObjectiveSchema)) body: CreateGeneralObjectiveInput,
  ): Promise<GeneralObjectiveDto> {
    return this.svc.createGeneralObjective(body);
  }

  @Put('general-objectives/:id')
  @Roles(UserRole.ADMIN)
  updateGeneralObjective(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateGeneralObjectiveSchema)) body: UpdateGeneralObjectiveInput,
  ): Promise<GeneralObjectiveDto> {
    return this.svc.updateGeneralObjective(id, body);
  }

  @Post('general-objectives/:id/archive')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  archiveGeneralObjective(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.svc.archiveGeneralObjective(id);
  }

  @Post('general-objectives/:id/sub-objectives')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  createSubObjective(
    @Param('id', ParseIntPipe) objectiveId: number,
    @Body(new ZodValidationPipe(createSubObjectiveSchema)) body: CreateSubObjectiveInput,
  ): Promise<SubObjectiveDto> {
    return this.svc.createSubObjective(objectiveId, body);
  }

  @Put('sub-objectives/:id')
  @Roles(UserRole.ADMIN)
  updateSubObjective(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateSubObjectiveSchema)) body: UpdateSubObjectiveInput,
  ): Promise<SubObjectiveDto> {
    return this.svc.updateSubObjective(id, body);
  }

  @Post('sub-objectives/:id/archive')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  archiveSubObjective(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.svc.archiveSubObjective(id);
  }

  // ── 4. Human Tools ──────────────────────────────────────────────────

  @Get('human-tools')
  @Roles(UserRole.ADMIN, UserRole.ADVISER)
  listHumanTools(@Query('q') q?: string): Promise<HumanToolDto[]> {
    return this.svc.listHumanTools(q);
  }

  @Post('human-tools')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  createHumanTool(
    @Body(new ZodValidationPipe(createHumanToolSchema)) body: CreateHumanToolInput,
  ): Promise<HumanToolDto> {
    return this.svc.createHumanTool(body);
  }

  @Put('human-tools/:id')
  @Roles(UserRole.ADMIN)
  updateHumanTool(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateHumanToolSchema)) body: UpdateHumanToolInput,
  ): Promise<HumanToolDto> {
    return this.svc.updateHumanTool(id, body);
  }

  @Post('human-tools/:id/archive')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  archiveHumanTool(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.svc.archiveHumanTool(id);
  }

  // ── 5. Official Text Categories ─────────────────────────────────────

  @Get('official-text-categories')
  @Roles(UserRole.ADMIN, UserRole.ADVISER)
  listOfficialTextCategories(): Promise<OfficialTextCategoryDto[]> {
    return this.svc.listOfficialTextCategories();
  }

  @Post('official-text-categories')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  createOfficialTextCategory(
    @Body(new ZodValidationPipe(createOfficialTextCategorySchema))
    body: CreateOfficialTextCategoryInput,
  ): Promise<OfficialTextCategoryDto> {
    return this.svc.createOfficialTextCategory(body);
  }

  @Put('official-text-categories/:id')
  @Roles(UserRole.ADMIN)
  updateOfficialTextCategory(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateOfficialTextCategorySchema))
    body: UpdateOfficialTextCategoryInput,
  ): Promise<OfficialTextCategoryDto> {
    return this.svc.updateOfficialTextCategory(id, body);
  }

  @Post('official-text-categories/:id/archive')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  archiveOfficialTextCategory(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.svc.archiveOfficialTextCategory(id);
  }

  // ── 6. Official Texts ───────────────────────────────────────────────

  @Get('official-texts')
  @Roles(UserRole.ADMIN, UserRole.ADVISER)
  listOfficialTexts(@Query('q') q?: string): Promise<OfficialTextDto[]> {
    return this.svc.listOfficialTexts(q);
  }

  @Post('official-texts')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  createOfficialText(
    @Body(new ZodValidationPipe(createOfficialTextSchema)) body: CreateOfficialTextInput,
  ): Promise<OfficialTextDto> {
    return this.svc.createOfficialText(body);
  }

  @Put('official-texts/:id')
  @Roles(UserRole.ADMIN)
  updateOfficialText(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateOfficialTextSchema)) body: UpdateOfficialTextInput,
  ): Promise<OfficialTextDto> {
    return this.svc.updateOfficialText(id, body);
  }

  @Post('official-texts/:id/archive')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  archiveOfficialText(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.svc.archiveOfficialText(id);
  }
}
