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
  changeClassSchema,
  type ChangeClassInput,
  createStudentSchema,
  type CreateStudentInput,
  removeStudentSchema,
  type RemoveStudentInput,
  type StudentDetail,
  type StudentSearchResult,
  updateStudentSchema,
  type UpdateStudentInput,
} from '@oriachad/shared';
import { AdviserScoped, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { StudentsService } from './students.service';

@AdviserScoped()
@Controller('students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get()
  async list(
    @Scope() scope: OwnerScope,
    @Query('classId') classId?: string,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    return this.studentsService.list(scope, {
      classId: classId ? Number(classId) : undefined,
      q,
      status,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      sortBy,
      sortOrder,
    });
  }

  @Get('search')
  async search(
    @Scope() scope: OwnerScope,
    @Query('q') q?: string,
  ): Promise<StudentSearchResult[]> {
    return this.studentsService.search(scope, q ?? '');
  }

  @Post()
  @HttpCode(201)
  async create(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(createStudentSchema)) body: CreateStudentInput,
  ): Promise<StudentDetail> {
    return this.studentsService.create(scope, body);
  }

  @Get(':id')
  async get(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<StudentDetail> {
    return this.studentsService.get(scope, id);
  }

  @Patch(':id')
  async update(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateStudentSchema)) body: UpdateStudentInput,
  ) {
    return this.studentsService.update(scope, id, body);
  }

  @Post(':id/change-class')
  @HttpCode(200)
  async changeClass(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(changeClassSchema)) body: ChangeClassInput,
  ) {
    return this.studentsService.changeClass(scope, id, body.classId);
  }

  @Post(':id/remove')
  @HttpCode(200)
  async remove(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(removeStudentSchema)) body: RemoveStudentInput,
  ) {
    return this.studentsService.remove(scope, id, body);
  }

  @Post(':id/restore')
  @HttpCode(200)
  async restore(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.studentsService.restore(scope, id);
  }
}
