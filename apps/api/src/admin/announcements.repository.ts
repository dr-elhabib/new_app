import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  type AdminAnnouncementView,
  type AnnouncementCreateInput,
  type AnnouncementUpdateInput,
} from '@oriachad/shared';
import { count, desc, eq } from 'drizzle-orm';
import { toAnnouncementView } from '../announcements/announcements.repository';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { announcementReads, announcements } from '../db/schema/index';

function toAdminAnnouncementView(
  row: typeof announcements.$inferSelect,
  readCount: number,
): AdminAnnouncementView {
  return {
    ...toAnnouncementView(row),
    readCount,
  };
}

@Injectable()
export class AnnouncementsAdminRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async listWithReadCounts(executor: Executor = this.db): Promise<AdminAnnouncementView[]> {
    const rows = await executor
      .select({
        announcement: announcements,
        readCount: count(announcementReads.id),
      })
      .from(announcements)
      .leftJoin(announcementReads, eq(announcementReads.announcementId, announcements.id))
      .groupBy(announcements.id)
      .orderBy(desc(announcements.createdAt));

    return rows.map((r) => toAdminAnnouncementView(r.announcement, Number(r.readCount)));
  }

  async findWithReadCountById(
    executor: Executor = this.db,
    id: number,
  ): Promise<AdminAnnouncementView | null> {
    const [row] = await executor
      .select({
        announcement: announcements,
        readCount: count(announcementReads.id),
      })
      .from(announcements)
      .leftJoin(announcementReads, eq(announcementReads.announcementId, announcements.id))
      .where(eq(announcements.id, id))
      .groupBy(announcements.id)
      .limit(1);

    return row ? toAdminAnnouncementView(row.announcement, Number(row.readCount)) : null;
  }

  async create(
    executor: Executor = this.db,
    actorUserId: number,
    input: AnnouncementCreateInput,
  ): Promise<AdminAnnouncementView> {
    const [inserted] = await executor
      .insert(announcements)
      .values({
        titleAr: input.titleAr,
        bodyMd: input.bodyMd,
        kind: input.kind,
        versionTag: input.versionTag ?? null,
        imageUrl: input.imageUrl ?? null,
        ctaLabel: input.ctaLabel ?? null,
        ctaHref: input.ctaHref ?? null,
        targetPlan: input.targetPlan,
        priority: input.priority,
        isActive: input.isActive,
        startsAt: input.startsAt ? new Date(input.startsAt) : null,
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
        createdByUserId: actorUserId,
      })
      .returning();

    if (!inserted) {
      throw new AppError(ErrorCode.UNKNOWN);
    }
    return toAdminAnnouncementView(inserted, 0);
  }

  async update(
    executor: Executor = this.db,
    id: number,
    input: AnnouncementUpdateInput,
  ): Promise<boolean> {
    const patch: Partial<typeof announcements.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.titleAr !== undefined) patch.titleAr = input.titleAr;
    if (input.bodyMd !== undefined) patch.bodyMd = input.bodyMd;
    if (input.kind !== undefined) patch.kind = input.kind;
    if (input.versionTag !== undefined) patch.versionTag = input.versionTag ?? null;
    if (input.imageUrl !== undefined) patch.imageUrl = input.imageUrl ?? null;
    if (input.ctaLabel !== undefined) patch.ctaLabel = input.ctaLabel ?? null;
    if (input.ctaHref !== undefined) patch.ctaHref = input.ctaHref ?? null;
    if (input.targetPlan !== undefined) patch.targetPlan = input.targetPlan;
    if (input.priority !== undefined) patch.priority = input.priority;
    if (input.isActive !== undefined) patch.isActive = input.isActive;
    if (input.startsAt !== undefined) {
      patch.startsAt = input.startsAt ? new Date(input.startsAt) : null;
    }
    if (input.endsAt !== undefined) {
      patch.endsAt = input.endsAt ? new Date(input.endsAt) : null;
    }

    const updated = await executor
      .update(announcements)
      .set(patch)
      .where(eq(announcements.id, id))
      .returning();

    return updated.length > 0;
  }

  async deleteById(executor: Executor = this.db, id: number): Promise<boolean> {
    const deleted = await executor
      .delete(announcements)
      .where(eq(announcements.id, id))
      .returning();
    return deleted.length > 0;
  }
}
