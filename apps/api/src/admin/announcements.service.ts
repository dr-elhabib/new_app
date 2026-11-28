import { Injectable } from '@nestjs/common';
import {
  AppError,
  type AdminAnnouncementView,
  type AnnouncementCreateInput,
  type AnnouncementUpdateInput,
  ErrorCode,
} from '@oriachad/shared';
import { AnnouncementsAdminRepository } from './announcements.repository';

@Injectable()
export class AnnouncementsAdminService {
  constructor(private readonly repo: AnnouncementsAdminRepository) {}

  listAll(): Promise<AdminAnnouncementView[]> {
    return this.repo.listWithReadCounts(this.repo.executor);
  }

  create(actorUserId: number, input: AnnouncementCreateInput): Promise<AdminAnnouncementView> {
    return this.repo.create(this.repo.executor, actorUserId, input);
  }

  async update(id: number, input: AnnouncementUpdateInput): Promise<AdminAnnouncementView> {
    const existing = await this.repo.findWithReadCountById(this.repo.executor, id);
    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const mergedCtaLabel = input.ctaLabel !== undefined ? input.ctaLabel : existing.ctaLabel;
    const mergedCtaHref = input.ctaHref !== undefined ? input.ctaHref : existing.ctaHref;
    if (Boolean(mergedCtaLabel) !== Boolean(mergedCtaHref)) {
      throw new AppError(ErrorCode.VALIDATION, { field: mergedCtaLabel ? 'ctaHref' : 'ctaLabel' });
    }

    const mergedStartsAt = input.startsAt !== undefined ? input.startsAt : existing.startsAt;
    const mergedEndsAt = input.endsAt !== undefined ? input.endsAt : existing.endsAt;
    if (mergedStartsAt && mergedEndsAt && new Date(mergedEndsAt) <= new Date(mergedStartsAt)) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'endsAt' });
    }

    await this.repo.update(this.repo.executor, id, input);
    const updated = await this.repo.findWithReadCountById(this.repo.executor, id);
    if (!updated) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    return updated;
  }

  async remove(id: number): Promise<void> {
    const deleted = await this.repo.deleteById(this.repo.executor, id);
    if (!deleted) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
  }
}
