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
  acceptSuggestionSchema,
  type AcceptSuggestionInput,
  type AdviserSupportDto,
  type AuthPrincipal,
  createDiagnosisSchema,
  type CreateDiagnosisInput,
  type DiagnosisView,
  updateDiagnosisSchema,
  type UpdateDiagnosisInput,
  UserRole,
} from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AdminDiagnosesService } from './diagnoses.service';

@Controller('admin')
@Roles(UserRole.ADMIN)
export class AdminDiagnosesController {
  constructor(private readonly diagnosesService: AdminDiagnosesService) {}

  @Get('diagnoses')
  async list(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('analysis') analysis?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ): Promise<DiagnosisView[]> {
    return this.diagnosesService.list({ q, category, analysis, sortBy, sortOrder });
  }

  @Get('diagnoses/:id')
  async getById(@Param('id', ParseIntPipe) id: number): Promise<DiagnosisView> {
    return this.diagnosesService.getById(id);
  }

  @Post('diagnoses')
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(createDiagnosisSchema)) body: CreateDiagnosisInput,
  ): Promise<DiagnosisView> {
    return this.diagnosesService.create(body, user.userId);
  }

  @Put('diagnoses/:id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(updateDiagnosisSchema)) body: UpdateDiagnosisInput,
  ): Promise<DiagnosisView> {
    return this.diagnosesService.update(id, body, user.userId);
  }

  @Post('diagnoses/:id/archive')
  @HttpCode(HttpStatus.NO_CONTENT)
  async archive(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthPrincipal,
  ): Promise<void> {
    await this.diagnosesService.archive(id, user.userId);
  }

  @Get('supports/suggestions')
  async listSuggestions(): Promise<AdviserSupportDto[]> {
    return this.diagnosesService.listSuggestions();
  }

  @Post('supports/:id/accept')
  @HttpCode(HttpStatus.OK)
  async acceptSuggestion(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(acceptSuggestionSchema)) body: AcceptSuggestionInput,
  ): Promise<void> {
    await this.diagnosesService.acceptSuggestion(id, body?.diagnosisId, user.userId);
  }

  @Post('supports/:id/decline')
  @HttpCode(HttpStatus.OK)
  async declineSuggestion(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthPrincipal,
  ): Promise<void> {
    await this.diagnosesService.declineSuggestion(id, user.userId);
  }
}
