import { Injectable } from '@nestjs/common';
import { AppError, type AnnouncementView, type AuthPrincipal, ErrorCode } from '@oriachad/shared';
import { AnnouncementsRepository } from './announcements.repository';

@Injectable()
export class AnnouncementsService {
  constructor(private readonly repo: AnnouncementsRepository) {}

  async listUnread(principal: AuthPrincipal): Promise<AnnouncementView[]> {
    const plan = await this.repo.findLatestPlanForUser(this.repo.executor, principal.userId);
    return this.repo.findUnreadForUser(this.repo.executor, principal.userId, plan, new Date());
  }

  async markRead(principal: AuthPrincipal, id: number): Promise<void> {
    const exists = await this.repo.existsById(this.repo.executor, id);
    if (!exists) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    await this.repo.markRead(this.repo.executor, principal.userId, id);
  }
}
