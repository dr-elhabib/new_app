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
  Query,
} from '@nestjs/common';
import {
  interviewConductSchema,
  interviewCreateSchema,
  type InterviewConductInput,
  type InterviewCreateInput,
  type InterviewExport,
  type InterviewStatus,
  type InterviewUpdateInput,
  type InterviewView,
  interviewUpdateSchema,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { InterviewsService } from './interviews.service';

@AdviserScoped()
@Controller('interviews')
export class InterviewsController {
  constructor(private readonly interviewsService: InterviewsService) {}

  @Post()
  @AllowPreviousYear()
  async create(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(interviewCreateSchema))
    body: InterviewCreateInput,
  ): Promise<InterviewView> {
    return this.interviewsService.create(scope, body);
  }

  @Get()
  @AllowPreviousYear()
  async list(
    @Scope() scope: OwnerScope,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('studentId') studentId?: string,
    @Query('status') status?: InterviewStatus,
  ): Promise<InterviewView[]> {
    return this.interviewsService.list(scope, {
      from,
      to,
      studentId: studentId ? Number(studentId) : undefined,
      status,
    });
  }

  @Get(':id')
  @AllowPreviousYear()
  async getById(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<InterviewView> {
    return this.interviewsService.getById(scope, id);
  }

  @Get(':id/print')
  @AllowPreviousYear()
  async print(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<InterviewExport> {
    return this.interviewsService.exportView(scope, id);
  }

  @Patch(':id')
  @AllowPreviousYear()
  async update(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(interviewUpdateSchema))
    body: InterviewUpdateInput,
  ): Promise<InterviewView> {
    return this.interviewsService.update(scope, id, body);
  }

  @Post(':id/conduct')
  @HttpCode(HttpStatus.OK)
  @AllowPreviousYear()
  async conduct(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(interviewConductSchema))
    body: InterviewConductInput,
  ): Promise<InterviewView> {
    return this.interviewsService.conduct(scope, id, body);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @AllowPreviousYear()
  async cancel(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<InterviewView> {
    return this.interviewsService.cancel(scope, id);
  }
}
