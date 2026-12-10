import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import {
  type AuthPrincipal,
  type HelpdeskAdminChatListItemView,
  type HelpdeskAdminChatMessageCreateInput,
  helpdeskAdminChatMessageCreateSchema,
  type HelpdeskAfterQueryInput,
  helpdeskAfterQuerySchema,
  type HelpdeskChatMessageView,
  type HelpdeskChatView,
  UserRole,
} from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { HelpdeskChatService } from './chat.service';

@Roles(UserRole.ADMIN)
@Controller('admin/helpdesk/chats')
export class HelpdeskAdminChatController {
  constructor(private readonly service: HelpdeskChatService) {}

  @Get()
  list(): Promise<HelpdeskAdminChatListItemView[]> {
    return this.service.listForAdmin();
  }

  @Get(':adviserId')
  get(@Param('adviserId', ParseIntPipe) adviserId: number): Promise<HelpdeskChatView> {
    return this.service.getForAdmin(adviserId);
  }

  @Get(':adviserId/messages')
  messages(
    @Param('adviserId', ParseIntPipe) adviserId: number,
    @Query(new ZodValidationPipe(helpdeskAfterQuerySchema)) query: HelpdeskAfterQueryInput,
  ): Promise<HelpdeskChatMessageView[]> {
    return this.service.messagesAfterForAdmin(adviserId, query.after);
  }

  @Post(':adviserId/messages')
  @HttpCode(201)
  postMessage(
    @CurrentUser() admin: AuthPrincipal,
    @Param('adviserId', ParseIntPipe) adviserId: number,
    @Body(new ZodValidationPipe(helpdeskAdminChatMessageCreateSchema))
    body: HelpdeskAdminChatMessageCreateInput,
  ): Promise<HelpdeskChatMessageView> {
    return this.service.postSupportMessage(admin, adviserId, body.body);
  }
}
