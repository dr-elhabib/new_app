import { Inject, Injectable } from '@nestjs/common';
import {
  type AnnouncementKind,
  type AnnouncementTargetPlan,
  type AnnouncementView,
} from '@oriachad/shared';
import { and, desc, eq, gte, inArray, isNull, lte, notExists, or } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { announcementReads, announcements, subscriptions } from '../db/schema/index';

export function toAnnouncementView(row: typeof announcements.$inferSelect): AnnouncementView {
  return {
    id: row.id,
    titleAr: row.titleAr,
    bodyMd: row.bodyMd,
    kind: row.kind as AnnouncementKind,
    versionTag: row.versionTag ?? null,
    imageUrl: row.imageUrl ?? null,
    ctaLabel: row.ctaLabel ?? null,
    ctaHref: row.ctaHref ?? null,
    targetPlan: row.targetPlan as AnnouncementTargetPlan,
    priority: row.priority,
    isActive: row.isActive,
    startsAt: row.startsAt ? row.startsAt.toISOString() : null,
    endsAt: row.endsAt ? row.endsAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class AnnouncementsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async findLatestPlanForUser(executor: Executor = this.db, userId: number): Promise<string | null> {
    const [row] = await executor
      .select({ plan: subscriptions.plan })
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .orderBy(desc(subscriptions.endsOn), desc(subscriptions.id))
      .limit(1);
    return row?.plan ?? null;
  }

  async findUnreadForUser(
    executor: Executor = this.db,
    userId: number,
    userPlan: string | null,
    now: Date,
  ): Promise<AnnouncementView[]> {
    const planFilter = userPlan
      ? inArray(announcements.targetPlan, ['ALL', userPlan])
      : eq(announcements.targetPlan, 'ALL');

    const rows = await executor
      .select()
      .from(announcements)
      .where(
        and(
          eq(announcements.isActive, true),
          or(isNull(announcements.startsAt), lte(announcements.startsAt, now)),
          or(isNull(announcements.endsAt), gte(announcements.endsAt, now)),
          planFilter,
          notExists(
            executor
              .select({ id: announcementReads.id })
              .from(announcementReads)
              .where(
                and(
                  eq(announcementReads.announcementId, announcements.id),
                  eq(announcementReads.userId, userId),
                ),
              ),
          ),
        ),
      )
      .orderBy(desc(announcements.priority), desc(announcements.createdAt));

    return rows.map(toAnnouncementView);
  }

  async existsById(executor: Executor = this.db, id: number): Promise<boolean> {
    const [row] = await executor
      .select({ id: announcements.id })
      .from(announcements)
      .where(eq(announcements.id, id))
      .limit(1);
    return row !== undefined;
  }

  async markRead(
    executor: Executor = this.db,
    userId: number,
    announcementId: number,
  ): Promise<void> {
    await executor
      .insert(announcementReads)
      .values({ userId, announcementId })
      .onConflictDoNothing();
  }
}
