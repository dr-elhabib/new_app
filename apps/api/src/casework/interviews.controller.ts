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
  Res,
} from '@nestjs/common';
import {
  interviewConductSchema,
  interviewCreateSchema,
  interviewEndSchema,
  type InterviewConductInput,
  type InterviewCreateInput,
  type InterviewEndInput,
  type InterviewExport,
  type InterviewStatus,
  type InterviewSubmitInput,
  type InterviewUpdateInput,
  type InterviewView,
  interviewSubmitSchema,
  interviewUpdateSchema,
  selectSupportsSchema,
  type SelectSupportsInput,
  type SelectSupportsView,
} from '@oriachad/shared';
import type { Response } from 'express';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { InterviewsService } from './interviews.service';

@AdviserScoped()
@Controller('interviews')
export class InterviewsController {
  constructor(private readonly interviewsService: InterviewsService) {}

  @Post()
  async create(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(interviewCreateSchema))
    body: InterviewCreateInput,
  ): Promise<InterviewView> {
    return this.interviewsService.create(scope, body);
  }

  /** Offline notes (2.23): 201 when new, 200 with the first interview on a repeat. */
  @Post('submit')
  async submit(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(interviewSubmitSchema)) body: InterviewSubmitInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<InterviewView> {
    const { view, created } = await this.interviewsService.submit(scope, body);
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return view;
  }

  @Get()
  @AllowPreviousYear()
  async list(
    @Scope() scope: OwnerScope,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('studentId') studentId?: string,
    @Query('status') status?: InterviewStatus,
    @Query('kind') kind?: string,
    @Query('withParent') withParent?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    return this.interviewsService.list(scope, {
      from,
      to,
      studentId: studentId ? Number(studentId) : undefined,
      status,
      kind: kind as 'INDIVIDUAL' | 'GROUP' | undefined,
      withParent: withParent === 'true' ? true : withParent === 'false' ? false : undefined,
      q,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      sortBy,
      sortOrder,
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
  async update(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(interviewUpdateSchema))
    body: InterviewUpdateInput,
  ): Promise<InterviewView> {
    return this.interviewsService.update(scope, id, body);
  }

  @Post(':id/start')
  @HttpCode(HttpStatus.OK)
  async start(@Scope() scope: OwnerScope, @Param('id', ParseIntPipe) id: number): Promise<InterviewView> {
    return this.interviewsService.start(scope, id);
  }

  @Post(':id/reopen')
  @HttpCode(HttpStatus.OK)
  async reopen(@Scope() scope: OwnerScope, @Param('id', ParseIntPipe) id: number): Promise<InterviewView> {
    return this.interviewsService.reopen(scope, id);
  }

  @Post(':id/end')
  @HttpCode(HttpStatus.OK)
  async end(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(interviewEndSchema)) body: InterviewEndInput,
  ): Promise<{ current: InterviewView; next?: InterviewView }> {
    return this.interviewsService.end(scope, id, body);
  }

  @Post(':id/select-supports')
  @HttpCode(HttpStatus.OK)
  async selectSupports(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(selectSupportsSchema)) body: SelectSupportsInput,
  ): Promise<SelectSupportsView> {
    return this.interviewsService.selectSupports(scope, id, body);
  }

  @Get(':id/select-supports/:diagnosisId')
  async getSelectSupports(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Param('diagnosisId', ParseIntPipe) diagnosisId: number,
  ): Promise<SelectSupportsView> {
    return this.interviewsService.getSelectSupports(scope, id, diagnosisId);
  }

  @Post(':id/conduct')
  @HttpCode(HttpStatus.OK)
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
  async cancel(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<InterviewView> {
    return this.interviewsService.cancel(scope, id);
  }
}
