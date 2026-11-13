import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post } from '@nestjs/common';
import {
  type FollowUpCloseInput,
  followUpCloseSchema,
  type FollowUpCreateInput,
  followUpCreateSchema,
  type FollowUpRow,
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
  list(@Scope() scope: OwnerScope): Promise<FollowUpRow[]> {
    return this.followUps.list(scope);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(followUpCreateSchema)) body: FollowUpCreateInput,
  ): Promise<FollowUpRow> {
    return this.followUps.create(scope, body);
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

  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  close(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(followUpCloseSchema)) body: FollowUpCloseInput,
  ): Promise<FollowUpRow> {
    return this.followUps.close(scope, id, body);
  }
}
