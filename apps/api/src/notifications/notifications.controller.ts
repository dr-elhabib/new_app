import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { type AuthPrincipal, type StoredNotification, UserRole } from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { NotificationsService } from './notifications.service';

@Roles(UserRole.ADVISER, UserRole.ADMIN)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() principal: AuthPrincipal,
    @Query('unread') unread?: string,
    @Query('limit') limit?: string,
  ): Promise<StoredNotification[]> {
    const unreadOnly = unread === '1' || unread === 'true';
    const parsedLimit = limit ? Number.parseInt(limit, 10) : 20;
    return this.notifications.list(principal, {
      unreadOnly,
      limit: Number.isNaN(parsedLimit) ? 20 : parsedLimit,
    });
  }

  @Get('unread-count')
  async unreadCount(@CurrentUser() principal: AuthPrincipal): Promise<{ count: number }> {
    const count = await this.notifications.unreadCount(principal);
    return { count };
  }

  @Post(':id/read')
  @HttpCode(204)
  async markRead(
    @CurrentUser() principal: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    await this.notifications.markRead(principal, id);
  }

  @Post('read-all')
  @HttpCode(204)
  async markAllRead(@CurrentUser() principal: AuthPrincipal): Promise<void> {
    await this.notifications.markAllRead(principal);
  }
}
