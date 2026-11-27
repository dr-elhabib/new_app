import { Injectable } from '@nestjs/common';
import {
  AppError,
  type AuthPrincipal,
  ErrorCode,
  type NotificationKind,
  type StoredNotification,
} from '@oriachad/shared';
import type { Executor } from '../db/client';
import {
  type ListNotificationsOptions,
  NotificationsRepository,
} from './notifications.repository';

export type { ListNotificationsOptions };

@Injectable()
export class NotificationsService {
  constructor(private readonly repo: NotificationsRepository) {}

  /**
   * Create an in-app notification. Can be run inside an existing transaction `tx`.
   */
  notify(
    userId: number,
    kind: NotificationKind,
    payload?: Record<string, unknown>,
    tx?: Executor,
  ): Promise<void> {
    return this.repo.insert(tx ?? this.repo.executor, userId, kind, payload ?? {});
  }

  list(principal: AuthPrincipal, opts?: ListNotificationsOptions): Promise<StoredNotification[]> {
    return this.repo.list(this.repo.executor, principal.userId, opts);
  }

  unreadCount(principal: AuthPrincipal): Promise<number> {
    return this.repo.unreadCount(this.repo.executor, principal.userId);
  }

  async markRead(principal: AuthPrincipal, id: number): Promise<void> {
    const target = await this.repo.findById(this.repo.executor, id);
    if (!target || target.userId !== principal.userId) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    if (target.readAt === null) {
      await this.repo.markRead(this.repo.executor, id);
    }
  }

  markAllRead(principal: AuthPrincipal): Promise<void> {
    return this.repo.markAllRead(this.repo.executor, principal.userId);
  }
}
