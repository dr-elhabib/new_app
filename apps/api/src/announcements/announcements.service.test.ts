import { describe, expect, it, vi } from 'vitest';
import { AppError, ErrorCode, UserRole, type AnnouncementView, type AuthPrincipal } from '@oriachad/shared';
import { AnnouncementsService } from './announcements.service';
import type { AnnouncementsRepository } from './announcements.repository';

const principal: AuthPrincipal = {
  userId: 42,
  adviserId: 42,
  yearId: 1,
  role: UserRole.ADVISER,
  status: 'ACTIVE',
  schoolType: 'MIDDLE',
};

const sampleView: AnnouncementView = {
  id: 1,
  titleAr: 'تحديث جديد',
  bodyMd: 'تفاصيل التحديث',
  kind: 'FEATURE',
  versionTag: 'v2.4.0',
  imageUrl: null,
  ctaLabel: null,
  ctaHref: null,
  targetPlan: 'TRIAL',
  priority: 10,
  isActive: true,
  startsAt: null,
  endsAt: null,
  createdAt: '2026-11-28T00:00:00.000Z',
  updatedAt: '2026-11-28T00:00:00.000Z',
};

describe('AnnouncementsService', () => {
  it('resolves latest user plan (even if expired) and returns unread announcements', async () => {
    const repo = {
      executor: {},
      findLatestPlanForUser: vi.fn().mockResolvedValue('TRIAL'),
      findUnreadForUser: vi.fn().mockResolvedValue([sampleView]),
      existsById: vi.fn(),
      markRead: vi.fn(),
    } as unknown as AnnouncementsRepository;

    const service = new AnnouncementsService(repo);
    const result = await service.listUnread(principal);

    expect(repo.findLatestPlanForUser).toHaveBeenCalledWith(repo.executor, 42);
    expect(repo.findUnreadForUser).toHaveBeenCalledWith(
      repo.executor,
      42,
      'TRIAL',
      expect.any(Date),
    );
    expect(result).toEqual([sampleView]);
  });

  it('passes null plan when user has no subscription', async () => {
    const repo = {
      executor: {},
      findLatestPlanForUser: vi.fn().mockResolvedValue(null),
      findUnreadForUser: vi.fn().mockResolvedValue([]),
      existsById: vi.fn(),
      markRead: vi.fn(),
    } as unknown as AnnouncementsRepository;

    const service = new AnnouncementsService(repo);
    await service.listUnread(principal);

    expect(repo.findUnreadForUser).toHaveBeenCalledWith(
      repo.executor,
      42,
      null,
      expect.any(Date),
    );
  });

  it('throws NOT_FOUND when marking a non-existent announcement as read', async () => {
    const repo = {
      executor: {},
      findLatestPlanForUser: vi.fn(),
      findUnreadForUser: vi.fn(),
      existsById: vi.fn().mockResolvedValue(false),
      markRead: vi.fn(),
    } as unknown as AnnouncementsRepository;

    const service = new AnnouncementsService(repo);
    await expect(service.markRead(principal, 999)).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    } satisfies Partial<AppError>);
    expect(repo.markRead).not.toHaveBeenCalled();
  });

  it('marks an existing announcement as read idempotently', async () => {
    const repo = {
      executor: {},
      findLatestPlanForUser: vi.fn(),
      findUnreadForUser: vi.fn(),
      existsById: vi.fn().mockResolvedValue(true),
      markRead: vi.fn().mockResolvedValue(undefined),
    } as unknown as AnnouncementsRepository;

    const service = new AnnouncementsService(repo);
    await service.markRead(principal, 1);
    await service.markRead(principal, 1);

    expect(repo.markRead).toHaveBeenCalledTimes(2);
    expect(repo.markRead).toHaveBeenCalledWith(repo.executor, 42, 1);
  });
});
