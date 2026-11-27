import { Inject, Injectable } from '@nestjs/common';
import { type NotificationKind, type StoredNotification } from '@oriachad/shared';
import { and, count, desc, eq, isNull } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { notifications } from '../db/schema/index';

export interface ListNotificationsOptions {
  unreadOnly?: boolean;
  limit?: number;
}

function toNotificationView(row: typeof notifications.$inferSelect): StoredNotification {
  return {
    id: row.id,
    kind: row.kind as NotificationKind,
    payload: (row.payload as Record<string, unknown>) ?? {},
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class NotificationsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async insert(
    executor: Executor = this.db,
    userId: number,
    kind: NotificationKind,
    payload: Record<string, unknown>,
  ): Promise<void> {
    await executor.insert(notifications).values({ userId, kind, payload });
  }

  async list(
    executor: Executor = this.db,
    userId: number,
    opts?: ListNotificationsOptions,
  ): Promise<StoredNotification[]> {
    const conditions = [eq(notifications.userId, userId)];
    if (opts?.unreadOnly) conditions.push(isNull(notifications.readAt));

    const rows = await executor
      .select()
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt))
      .limit(Math.min(opts?.limit ?? 20, 100));

    return rows.map(toNotificationView);
  }

  async unreadCount(executor: Executor = this.db, userId: number): Promise<number> {
    const [res] = await executor
      .select({ val: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
    return Number(res?.val ?? 0);
  }

  async findById(executor: Executor = this.db, id: number) {
    const [row] = await executor.select().from(notifications).where(eq(notifications.id, id)).limit(1);
    return row ?? null;
  }

  async markRead(executor: Executor = this.db, id: number): Promise<void> {
    await executor.update(notifications).set({ readAt: new Date() }).where(eq(notifications.id, id));
  }

  async markAllRead(executor: Executor = this.db, userId: number): Promise<void> {
    await executor
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  }
}
