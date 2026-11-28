import { Controller, Get, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { type AnnouncementView, type AuthPrincipal, UserRole } from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { AnnouncementsService } from './announcements.service';

@Roles(UserRole.ADVISER, UserRole.ADMIN)
@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get('unread')
  listUnread(@CurrentUser() principal: AuthPrincipal): Promise<AnnouncementView[]> {
    return this.announcements.listUnread(principal);
  }

  @Post(':id/read')
  @HttpCode(204)
  async markRead(
    @CurrentUser() principal: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    await this.announcements.markRead(principal, id);
  }
}
