import { describe, expect, it, vi } from 'vitest';
import { type AuthPrincipal, ErrorCode, UserRole } from '@oriachad/shared';
import type { Database } from '../db/client';
import type { NotificationsService } from '../notifications/notifications.service';
import type { HelpdeskChatRepository } from './chat.repository';
import { HelpdeskChatService } from './chat.service';

const adviser: AuthPrincipal = {
  userId: 10,
  adviserId: 10,
  role: UserRole.ADVISER,
  status: 'ACTIVE',
  schoolType: 'SECONDARY',
  yearId: 1,
};

describe('HelpdeskChatService', () => {
  it('getOwn returns empty messages when adviser has no chat yet', async () => {
    const repo = {
      findChatByAdviserId: vi.fn().mockResolvedValue(null),
    } as unknown as HelpdeskChatRepository;
    const service = new HelpdeskChatService(
      {} as Database,
      repo,
      {} as NotificationsService,
    );
    expect(await service.getOwn(adviser)).toEqual({ messages: [] });
  });

  it('getForAdmin throws NOT_FOUND when adviser has no chat', async () => {
    const repo = {
      findChatByAdviserId: vi.fn().mockResolvedValue(null),
    } as unknown as HelpdeskChatRepository;
    const service = new HelpdeskChatService(
      {} as Database,
      repo,
      {} as NotificationsService,
    );
    await expect(service.getForAdmin(99)).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
