import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import {
  type GroupCreateInput,
  groupCreateSchema,
  type GroupMembersInput,
  groupMembersSchema,
  type GroupRow,
  type GroupView,
  type InterviewView,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { GroupsService } from './groups.service';

@AdviserScoped()
@Controller('groups')
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Get()
  @AllowPreviousYear()
  list(
    @Scope() scope: OwnerScope,
    @Query('q') q?: string,
    @Query('source') source?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    return this.groups.list(scope, {
      q,
      source,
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
    @Body(new ZodValidationPipe(groupCreateSchema)) body: GroupCreateInput,
  ): Promise<GroupView> {
    return this.groups.create(scope, body);
  }

  @Get(':id')
  @AllowPreviousYear()
  get(@Scope() scope: OwnerScope, @Param('id', ParseIntPipe) id: number): Promise<GroupView> {
    return this.groups.get(scope, id);
  }

  @Put(':id/members')
  setMembers(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(groupMembersSchema)) body: GroupMembersInput,
  ): Promise<GroupView> {
    return this.groups.setMembers(scope, id, body.studentIds);
  }

  @Post(':id/sessions')
  @HttpCode(HttpStatus.CREATED)
  newSession(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<InterviewView> {
    return this.groups.newSession(scope, id);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.NO_CONTENT)
  archive(@Scope() scope: OwnerScope, @Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.groups.archive(scope, id);
  }
}
