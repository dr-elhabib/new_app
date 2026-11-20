import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  assignClassesSchema,
  type AssignClassesInput,
  createProfessorSchema,
  type CreateProfessorInput,
  patchProfessorSchema,
  type PatchProfessorInput,
  type ProfessorRow,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ProfessorsService } from './professors.service';

@AdviserScoped()
@Controller('professors')
export class ProfessorsController {
  constructor(private readonly professorsService: ProfessorsService) {}

  @Post()
  async create(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(createProfessorSchema)) body: CreateProfessorInput,
  ): Promise<ProfessorRow> {
    return this.professorsService.create(scope, body);
  }

  @Get()
  @AllowPreviousYear()
  async list(
    @Scope() scope: OwnerScope,
    @Query('subject') subject?: string,
    @Query('active') active?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    const activeBool = active !== undefined ? active === 'true' : undefined;
    return this.professorsService.list(scope, {
      subject,
      active: activeBool,
      q,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      sortBy,
      sortOrder,
    });
  }

  @Get(':id')
  @AllowPreviousYear()
  async get(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ProfessorRow> {
    return this.professorsService.get(scope, id);
  }

  @Patch(':id')
  async update(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(patchProfessorSchema)) body: PatchProfessorInput,
  ): Promise<ProfessorRow> {
    return this.professorsService.update(scope, id, body);
  }

  @Put(':id/assignments')
  @HttpCode(HttpStatus.OK)
  async assignClasses(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(assignClassesSchema)) body: AssignClassesInput,
  ): Promise<{ success: true }> {
    await this.professorsService.assignClasses(scope, id, body.classIds);
    return { success: true };
  }
}
