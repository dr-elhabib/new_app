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
  Query,
} from '@nestjs/common';
import {
  type BuildProgramReport,
  type BuildYearProgramInput,
  buildYearProgramSchema,
  type CreateProgramItemInput,
  createProgramItemSchema,
  type ProgramItemView,
  TaskStatus,
  type UpdateProgramItemInput,
  updateProgramItemSchema,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { YearProgramService } from './year-program.service';

const STATUSES = new Set<string>(Object.values(TaskStatus));

@AdviserScoped()
@Controller('program/year')
export class YearProgramController {
  constructor(private readonly program: YearProgramService) {}

  /** `view` (timeline | list) is a display choice; both get the same items. */
  @Get()
  @AllowPreviousYear()
  list(
    @Scope() scope: OwnerScope,
    @Query('status') status?: string,
    @Query('q') q?: string,
  ): Promise<ProgramItemView[]> {
    return this.program.list(
      scope,
      status && STATUSES.has(status) ? (status as TaskStatus) : undefined,
      q,
    );
  }

  @Post('build')
  @HttpCode(HttpStatus.OK)
  build(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(buildYearProgramSchema)) body: BuildYearProgramInput = {},
  ): Promise<BuildProgramReport> {
    return this.program.build(scope, body.cardIds, body.removeCardIds);
  }

  @Post('items')
  @HttpCode(HttpStatus.CREATED)
  create(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(createProgramItemSchema)) body: CreateProgramItemInput,
  ): Promise<ProgramItemView> {
    return this.program.create(scope, body);
  }

  @Patch('items/:id')
  update(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateProgramItemSchema)) body: UpdateProgramItemInput,
  ): Promise<ProgramItemView> {
    return this.program.update(scope, id, body);
  }

  @Delete('items/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Scope() scope: OwnerScope, @Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.program.remove(scope, id);
  }
}
