import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  type ActivateMembersInput,
  activateMembersSchema,
  type AuthPrincipal,
  type MemberDetailView,
  type MemberRow,
  type MembersFilterInput,
  membersFilterSchema,
  type RejectMemberInput,
  rejectMemberSchema,
  type SetPastYearEditInput,
  setPastYearEditSchema,
  UserRole,
} from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { MembersService } from './members.service';

@Controller('admin/members')
@Roles(UserRole.ADMIN)
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(membersFilterSchema)) filter: MembersFilterInput,
  ): Promise<{ items: MemberRow[]; total: number }> {
    return this.members.list(filter);
  }

  @Get(':id')
  getDetail(@Param('id', ParseIntPipe) id: number): Promise<MemberDetailView> {
    return this.members.getDetail(id);
  }

  @Post('activate')
  @HttpCode(200)
  activate(
    @CurrentUser() actor: AuthPrincipal,
    @Body(new ZodValidationPipe(activateMembersSchema)) body: ActivateMembersInput,
  ): Promise<{ activated: number }> {
    return this.members.activate(actor.userId, body.userIds);
  }

  @Post(':id/reject')
  @HttpCode(204)
  reject(
    @CurrentUser() actor: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(rejectMemberSchema)) body: RejectMemberInput,
  ): Promise<void> {
    return this.members.reject(actor.userId, id, body.reason);
  }

  @Post(':id/suspend')
  @HttpCode(204)
  suspend(
    @CurrentUser() actor: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    return this.members.suspend(actor.userId, id);
  }

  @Post(':id/reinstate')
  @HttpCode(204)
  reinstate(
    @CurrentUser() actor: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    return this.members.reinstate(actor.userId, id);
  }

  @Post(':id/past-year-edit')
  @HttpCode(200)
  setPastYearEdit(
    @CurrentUser() actor: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(setPastYearEditSchema)) body: SetPastYearEditInput,
  ): Promise<{ canEditPastYears: boolean }> {
    return this.members.setPastYearEdit(actor.userId, id, body.enabled);
  }
}
