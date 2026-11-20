import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  archiveClassSchema,
  type ArchiveClassInput,
  type ClassDetail,
  type ClassRow,
  createClassSchema,
  type CreateClassInput,
  patchClassSchema,
  type PatchClassInput,
} from '@oriachad/shared';
import { AdviserScoped, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ClassesService } from './classes.service';

@AdviserScoped()
@Controller('classes')
export class ClassesController {
  constructor(private readonly classesService: ClassesService) {}

  @Post()
  async create(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(createClassSchema)) body: CreateClassInput,
  ): Promise<ClassRow> {
    return this.classesService.create(scope, body);
  }

  @Get()
  async list(
    @Scope() scope: OwnerScope,
    @Query('level') level?: string,
    @Query('q') q?: string,
    @Query('hasStudents') hasStudents?: string,
    @Query('hasRepeaters') hasRepeaters?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ): Promise<ClassRow[]> {
    return this.classesService.list(scope, {
      level,
      q,
      hasStudents: hasStudents === 'true',
      hasRepeaters: hasRepeaters === 'true',
      sortBy,
      sortOrder,
    });
  }

  @Get(':id')
  async get(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ClassDetail> {
    return this.classesService.get(scope, id);
  }

  @Patch(':id')
  async update(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(patchClassSchema)) body: PatchClassInput,
  ): Promise<ClassDetail> {
    return this.classesService.update(scope, id, body);
  }

  @Post(':id/archive')
  @HttpCode(200)
  async archive(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(archiveClassSchema)) body: ArchiveClassInput,
  ): Promise<{ ok: true }> {
    return this.classesService.archive(scope, id, body);
  }
}
