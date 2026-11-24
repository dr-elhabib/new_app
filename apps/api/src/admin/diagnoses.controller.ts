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
import { DiagnosesService } from '../casework/diagnoses.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';

@Controller('admin')
@Roles(UserRole.ADMIN)
export class AdminDiagnosesController {
  constructor(private readonly diagnosesService: DiagnosesService) {}

  @Get('diagnoses')
  async list(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ): Promise<DiagnosisView[]> {
    return this.diagnosesService.adminList({ q, category, sortBy, sortOrder });
  }

  @Get('diagnoses/:id')
  async getById(@Param('id', ParseIntPipe) id: number): Promise<DiagnosisView> {
    return this.diagnosesService.adminGetById(id);
  }

  @Post('diagnoses')
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(createDiagnosisSchema)) body: CreateDiagnosisInput,
  ): Promise<DiagnosisView> {
    return this.diagnosesService.adminCreate(body, user.userId);
  }

  @Put('diagnoses/:id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(updateDiagnosisSchema)) body: UpdateDiagnosisInput,
  ): Promise<DiagnosisView> {
    return this.diagnosesService.adminUpdate(id, body, user.userId);
  }

  @Post('diagnoses/:id/archive')
  @HttpCode(HttpStatus.NO_CONTENT)
  async archive(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthPrincipal,
  ): Promise<void> {
    await this.diagnosesService.adminArchive(id, user.userId);
  }

  @Get('supports/suggestions')
  async listSuggestions(): Promise<AdviserSupportDto[]> {
    return this.diagnosesService.adminListSuggestions();
  }

  @Post('supports/:id/accept')
  @HttpCode(HttpStatus.OK)
  async acceptSuggestion(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(acceptSuggestionSchema)) body: AcceptSuggestionInput,
  ): Promise<void> {
    await this.diagnosesService.adminAcceptSuggestion(id, body?.diagnosisId, user.userId);
  }

  @Post('supports/:id/decline')
  @HttpCode(HttpStatus.OK)
  async declineSuggestion(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthPrincipal,
  ): Promise<void> {
    await this.diagnosesService.adminDeclineSuggestion(id, user.userId);
  }
}
