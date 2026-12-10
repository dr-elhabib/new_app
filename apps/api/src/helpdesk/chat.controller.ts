import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import {
  type AuthPrincipal,
  type HelpdeskAfterQueryInput,
  helpdeskAfterQuerySchema,
  type HelpdeskChatMessageCreateInput,
  helpdeskChatMessageCreateSchema,
  type HelpdeskChatMessageView,
  type HelpdeskChatView,
  UserRole,
} from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { HelpdeskChatService } from './chat.service';

@Roles(UserRole.ADVISER)
@Controller('helpdesk/chat')
export class HelpdeskChatController {
  constructor(private readonly service: HelpdeskChatService) {}

  @Get()
  get(@CurrentUser() principal: AuthPrincipal): Promise<HelpdeskChatView> {
    return this.service.getOwn(principal);
  }

  @Get('messages')
  messages(
    @CurrentUser() principal: AuthPrincipal,
    @Query(new ZodValidationPipe(helpdeskAfterQuerySchema)) query: HelpdeskAfterQueryInput,
  ): Promise<HelpdeskChatMessageView[]> {
    return this.service.ownMessagesAfter(principal, query.after);
  }

  @Post('messages')
  @HttpCode(201)
  postMessage(
    @CurrentUser() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(helpdeskChatMessageCreateSchema))
    body: HelpdeskChatMessageCreateInput,
  ): Promise<HelpdeskChatMessageView> {
    return this.service.postAdviserMessage(principal, body);
  }
}
