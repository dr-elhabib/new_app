import { Inject, Injectable } from '@nestjs/common';
import { AppError, type AuthPrincipal, ErrorCode, type StoredNotification } from '@oriachad/shared';
import { and, count, desc, eq, isNull } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { notifications } from '../db/schema/index';

export interface ListNotificationsOptions {
  unreadOnly?: boolean;
  limit?: number;
}

@Injectable()
export class NotificationsService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /**
   * Create an in-app notification. Can be run inside an existing transaction `tx`.
   */
  async notify(
    userId: number,
    kind: string,
    payload?: Record<string, unknown>,
    tx?: Database,
  ): Promise<void> {
    const client = tx ?? this.db;
    await client.insert(notifications).values({
      userId,
      kind,
      payload: payload ?? {},
    });
  }

  async list(
    principal: AuthPrincipal,
    opts?: ListNotificationsOptions,
  ): Promise<StoredNotification[]> {
    const conditions = [eq(notifications.userId, principal.userId)];
    if (opts?.unreadOnly) {
      conditions.push(isNull(notifications.readAt));
    }

    const rows = await this.db
      .select()
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt))
      .limit(Math.min(opts?.limit ?? 20, 100));

    return rows.map((r) => this.toStored(r));
  }

  async unreadCount(principal: AuthPrincipal): Promise<number> {
    const [res] = await this.db
      .select({ val: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, principal.userId), isNull(notifications.readAt)));

    return Number(res?.val ?? 0);
  }

  async markRead(principal: AuthPrincipal, id: number): Promise<void> {
    const [target] = await this.db
      .select()
      .from(notifications)
      .where(eq(notifications.id, id))
      .limit(1);

    if (!target || target.userId !== principal.userId) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    if (target.readAt === null) {
      await this.db
        .update(notifications)
        .set({ readAt: new Date() })
        .where(eq(notifications.id, id));
    }
  }

  async markAllRead(principal: AuthPrincipal): Promise<void> {
    await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, principal.userId), isNull(notifications.readAt)));
  }

  private toStored(row: typeof notifications.$inferSelect): StoredNotification {
    return {
      id: row.id,
      kind: row.kind,
      payload: (row.payload as Record<string, unknown>) ?? {},
      readAt: row.readAt ? row.readAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
