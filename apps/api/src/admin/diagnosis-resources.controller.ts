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
  createDiagnosisCategorySchema,
  type CreateDiagnosisCategoryInput,
  createDirectionShedSchema,
  type CreateDirectionShedInput,
  createRequiredProcedureSchema,
  type CreateRequiredProcedureInput,
  createSupportCounselorSchema,
  type CreateSupportCounselorInput,
  createSupportStudentSchema,
  type CreateSupportStudentInput,
  type DiagnosisCategoryDto,
  type DiagnosisResourceIdsInput,
  diagnosisResourceIdsSchema,
  type DirectionShedDto,
  type RequiredProcedureDto,
  type SupportCounselorDto,
  type SupportStudentDto,
  updateDiagnosisCategorySchema,
  type UpdateDiagnosisCategoryInput,
  updateDirectionShedSchema,
  type UpdateDirectionShedInput,
  updateRequiredProcedureSchema,
  type UpdateRequiredProcedureInput,
  updateSupportCounselorSchema,
  type UpdateSupportCounselorInput,
  updateSupportStudentSchema,
  type UpdateSupportStudentInput,
  UserRole,
  type AuthPrincipal,
} from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DiagnosisResourcesService } from './diagnosis-resources.service';

@Controller('admin')
@Roles(UserRole.ADMIN, UserRole.ADVISER)
export class AdminDiagnosisResourcesController {
  constructor(private readonly svc: DiagnosisResourcesService) {}

  // ── Diagnosis Categories ──────────────────────────────────────────

  @Get('diagnosis-categories')
  listDiagnosisCategories(@Query('q') q?: string): Promise<DiagnosisCategoryDto[]> {
    return this.svc.listDiagnosisCategories(q);
  }

  @Post('diagnosis-categories')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  createDiagnosisCategory(
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(createDiagnosisCategorySchema)) body: CreateDiagnosisCategoryInput,
  ): Promise<DiagnosisCategoryDto> {
    return this.svc.createDiagnosisCategory(user, body);
  }

  @Put('diagnosis-categories/:id')
  @Roles(UserRole.ADMIN)
  updateDiagnosisCategory(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateDiagnosisCategorySchema)) body: UpdateDiagnosisCategoryInput,
  ): Promise<DiagnosisCategoryDto> {
    return this.svc.updateDiagnosisCategory(id, body);
  }

  @Post('diagnosis-categories/:id/archive')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  archiveDiagnosisCategory(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.svc.archiveDiagnosisCategory(id);
  }

  // ── Support Students ──────────────────────────────────────────────

  @Get('support-students')
  listSupportStudents(
    @CurrentUser() user: AuthPrincipal,
    @Query('q') q?: string,
  ): Promise<SupportStudentDto[]> {
    return this.svc.listSupportStudents(user, q);
  }

  @Post('support-students')
  @HttpCode(HttpStatus.CREATED)
  createSupportStudent(
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(createSupportStudentSchema)) body: CreateSupportStudentInput,
  ): Promise<SupportStudentDto> {
    return this.svc.createSupportStudent(user, body);
  }

  @Post('support-students/:id/publish')
  @Roles(UserRole.ADMIN)
  publishSupportStudent(@Param('id', ParseIntPipe) id: number): Promise<SupportStudentDto> {
    return this.svc.publishSupportStudent(id);
  }

  @Post('support-students/:id/unpublish')
  @Roles(UserRole.ADMIN)
  unpublishSupportStudent(@Param('id', ParseIntPipe) id: number): Promise<SupportStudentDto> {
    return this.svc.unpublishSupportStudent(id);
  }

  @Put('support-students/:id')
  updateSupportStudent(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateSupportStudentSchema)) body: UpdateSupportStudentInput,
  ): Promise<SupportStudentDto> {
    return this.svc.updateSupportStudent(id, body);
  }

  @Post('support-students/:id/archive')
  @HttpCode(HttpStatus.NO_CONTENT)
  archiveSupportStudent(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.svc.archiveSupportStudent(id);
  }

  // ── Support Counselors ────────────────────────────────────────────

  @Get('support-counselors')
  listSupportCounselors(
    @CurrentUser() user: AuthPrincipal,
    @Query('q') q?: string,
  ): Promise<SupportCounselorDto[]> {
    return this.svc.listSupportCounselors(user, q);
  }

  @Post('support-counselors')
  @HttpCode(HttpStatus.CREATED)
  createSupportCounselor(
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(createSupportCounselorSchema)) body: CreateSupportCounselorInput,
  ): Promise<SupportCounselorDto> {
    return this.svc.createSupportCounselor(user, body);
  }

  @Post('support-counselors/:id/publish')
  @Roles(UserRole.ADMIN)
  publishSupportCounselor(@Param('id', ParseIntPipe) id: number): Promise<SupportCounselorDto> {
    return this.svc.publishSupportCounselor(id);
  }

  @Post('support-counselors/:id/unpublish')
  @Roles(UserRole.ADMIN)
  unpublishSupportCounselor(@Param('id', ParseIntPipe) id: number): Promise<SupportCounselorDto> {
    return this.svc.unpublishSupportCounselor(id);
  }

  @Put('support-counselors/:id')
  updateSupportCounselor(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateSupportCounselorSchema)) body: UpdateSupportCounselorInput,
  ): Promise<SupportCounselorDto> {
    return this.svc.updateSupportCounselor(id, body);
  }

  @Post('support-counselors/:id/archive')
  @HttpCode(HttpStatus.NO_CONTENT)
  archiveSupportCounselor(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.svc.archiveSupportCounselor(id);
  }

  // ── Required Procedures ───────────────────────────────────────────

  @Get('required-procedures')
  listRequiredProcedures(@Query('q') q?: string): Promise<RequiredProcedureDto[]> {
    return this.svc.listRequiredProcedures(q);
  }

  @Post('required-procedures')
  @HttpCode(HttpStatus.CREATED)
  createRequiredProcedure(
    @Body(new ZodValidationPipe(createRequiredProcedureSchema)) body: CreateRequiredProcedureInput,
  ): Promise<RequiredProcedureDto> {
    return this.svc.createRequiredProcedure(body);
  }

  @Put('required-procedures/:id')
  updateRequiredProcedure(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateRequiredProcedureSchema)) body: UpdateRequiredProcedureInput,
  ): Promise<RequiredProcedureDto> {
    return this.svc.updateRequiredProcedure(id, body);
  }

  @Post('required-procedures/:id/archive')
  @HttpCode(HttpStatus.NO_CONTENT)
  archiveRequiredProcedure(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.svc.archiveRequiredProcedure(id);
  }

  // ── Direction Sheds ───────────────────────────────────────────────

  @Get('direction-sheds')
  listDirectionSheds(@Query('q') q?: string): Promise<DirectionShedDto[]> {
    return this.svc.listDirectionSheds(q);
  }

  @Post('direction-sheds')
  @HttpCode(HttpStatus.CREATED)
  createDirectionShed(
    @Body(new ZodValidationPipe(createDirectionShedSchema)) body: CreateDirectionShedInput,
  ): Promise<DirectionShedDto> {
    return this.svc.createDirectionShed(body);
  }

  @Put('direction-sheds/:id')
  updateDirectionShed(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateDirectionShedSchema)) body: UpdateDirectionShedInput,
  ): Promise<DirectionShedDto> {
    return this.svc.updateDirectionShed(id, body);
  }

  @Post('direction-sheds/:id/archive')
  @HttpCode(HttpStatus.NO_CONTENT)
  archiveDirectionShed(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.svc.archiveDirectionShed(id);
  }

  // ── Link resources to diagnoses ───────────────────────────────────

  @Put('diagnoses/:id/support-students')
  @HttpCode(HttpStatus.NO_CONTENT)
  setDiagnosisSupportStudents(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(diagnosisResourceIdsSchema)) body: DiagnosisResourceIdsInput,
  ): Promise<void> {
    return this.svc.setDiagnosisSupportStudents(id, body.ids);
  }

  @Put('diagnoses/:id/support-counselors')
  @HttpCode(HttpStatus.NO_CONTENT)
  setDiagnosisSupportCounselors(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(diagnosisResourceIdsSchema)) body: DiagnosisResourceIdsInput,
  ): Promise<void> {
    return this.svc.setDiagnosisSupportCounselors(id, body.ids);
  }

  @Put('diagnoses/:id/required-procedures')
  @HttpCode(HttpStatus.NO_CONTENT)
  setDiagnosisRequiredProcedures(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(diagnosisResourceIdsSchema)) body: DiagnosisResourceIdsInput,
  ): Promise<void> {
    return this.svc.setDiagnosisRequiredProcedures(id, body.ids);
  }

  @Put('diagnoses/:id/direction-sheds')
  @HttpCode(HttpStatus.NO_CONTENT)
  setDiagnosisDirectionSheds(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(diagnosisResourceIdsSchema)) body: DiagnosisResourceIdsInput,
  ): Promise<void> {
    return this.svc.setDiagnosisDirectionSheds(id, body.ids);
  }
}
