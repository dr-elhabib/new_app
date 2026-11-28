import { describe, expect, it, vi } from 'vitest';
import { AppError, ErrorCode, type AdminAnnouncementView } from '@oriachad/shared';
import { AnnouncementsAdminService } from './announcements.service';
import type { AnnouncementsAdminRepository } from './announcements.repository';

const sampleAdminView: AdminAnnouncementView = {
  id: 1,
  titleAr: 'إعلان',
  bodyMd: 'محتوى',
  kind: 'AD',
  versionTag: null,
  imageUrl: null,
  ctaLabel: null,
  ctaHref: null,
  targetPlan: 'ALL',
  priority: 0,
  isActive: true,
  startsAt: null,
  endsAt: null,
  createdAt: '2026-11-28T00:00:00.000Z',
  updatedAt: '2026-11-28T00:00:00.000Z',
  readCount: 5,
};

describe('AnnouncementsAdminService', () => {
  it('lists all announcements with read counts', async () => {
    const repo = {
      executor: {},
      listWithReadCounts: vi.fn().mockResolvedValue([sampleAdminView]),
    } as unknown as AnnouncementsAdminRepository;

    const service = new AnnouncementsAdminService(repo);
    const result = await service.listAll();
    expect(result).toEqual([sampleAdminView]);
  });

  it('creates an announcement with actorUserId', async () => {
    const repo = {
      executor: {},
      create: vi.fn().mockResolvedValue({ ...sampleAdminView, readCount: 0 }),
    } as unknown as AnnouncementsAdminRepository;

    const service = new AnnouncementsAdminService(repo);
    const created = await service.create(1, {
      titleAr: 'إعلان',
      bodyMd: 'محتوى',
      kind: 'AD',
      targetPlan: 'ALL',
      priority: 0,
      isActive: true,
    });
    expect(created.readCount).toBe(0);
    expect(repo.create).toHaveBeenCalledWith(repo.executor, 1, expect.objectContaining({ titleAr: 'إعلان' }));
  });

  it('throws NOT_FOUND when updating a missing announcement', async () => {
    const repo = {
      executor: {},
      findWithReadCountById: vi.fn().mockResolvedValue(null),
      update: vi.fn(),
    } as unknown as AnnouncementsAdminRepository;

    const service = new AnnouncementsAdminService(repo);
    await expect(service.update(999, { isActive: false })).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    } satisfies Partial<AppError>);
  });

  it('throws NOT_FOUND when deleting a missing announcement', async () => {
    const repo = {
      executor: {},
      deleteById: vi.fn().mockResolvedValue(false),
    } as unknown as AnnouncementsAdminRepository;

    const service = new AnnouncementsAdminService(repo);
    await expect(service.remove(999)).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    } satisfies Partial<AppError>);
  });
});
