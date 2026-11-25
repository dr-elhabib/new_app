import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import {
  type FollowUpCloseInput,
  followUpCloseSchema,
  type FollowUpCreateInput,
  followUpCreateSchema,
  type FollowUpRow,
  type FollowUpUpdateInput,
  followUpUpdateSchema,
  type InterviewView,
  type TimelineEntry,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { FollowUpsService } from './follow-ups.service';

@AdviserScoped()
@Controller('follow-ups')
export class FollowUpsController {
  constructor(private readonly followUps: FollowUpsService) {}

  @Get()
  @AllowPreviousYear()
  list(
    @Scope() scope: OwnerScope,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('kind') kind?: string,
    @Query('stale') stale?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    return this.followUps.list(scope, {
      q,
      status,
      kind,
      stale,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      sortBy,
      sortOrder,
    });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(followUpCreateSchema)) body: FollowUpCreateInput,
  ): Promise<FollowUpRow> {
    return this.followUps.create(scope, body);
  }

  @Get(':id')
  @AllowPreviousYear()
  get(@Scope() scope: OwnerScope, @Param('id', ParseIntPipe) id: number): Promise<FollowUpRow> {
    return this.followUps.get(scope, id);
  }

  @Get(':id/timeline')
  @AllowPreviousYear()
  timeline(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<TimelineEntry[]> {
    return this.followUps.timeline(scope, id);
  }

  @Post(':id/interviews')
  @HttpCode(HttpStatus.CREATED)
  newInterview(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<InterviewView> {
    return this.followUps.newInterview(scope, id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  update(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(followUpUpdateSchema)) body: FollowUpUpdateInput,
  ): Promise<FollowUpRow> {
    return this.followUps.update(scope, id, body);
  }

  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  close(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(followUpCloseSchema)) body: FollowUpCloseInput,
  ): Promise<FollowUpRow> {
    return this.followUps.close(scope, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ success: true }> {
    await this.followUps.delete(scope, id);
    return { success: true };
  }
}
