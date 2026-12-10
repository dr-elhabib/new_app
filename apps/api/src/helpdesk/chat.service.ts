import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  type AuthPrincipal,
  ErrorCode,
  type HelpdeskAdminChatListItemView,
  type HelpdeskChatMessageCreateInput,
  type HelpdeskChatMessageView,
  type HelpdeskChatView,
  NotificationKind,
} from '@oriachad/shared';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { NotificationsService } from '../notifications/notifications.service';
import { HelpdeskChatRepository, toChatMessageView } from './chat.repository';

@Injectable()
export class HelpdeskChatService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly repo: HelpdeskChatRepository,
    private readonly notifications: NotificationsService,
  ) {}

  async getOwn(principal: AuthPrincipal): Promise<HelpdeskChatView> {
    const chat = await this.repo.findChatByAdviserId(this.db, principal.userId);
    if (!chat) return { messages: [] };

    await this.repo.markAdviserRead(this.db, chat.id, new Date());
    const rows = await this.repo.listMessages(this.db, chat.id);
    return {
      messages: rows.map((r) => toChatMessageView(r, principal.userId, 'ADVISER')),
    };
  }

  async ownMessagesAfter(
    principal: AuthPrincipal,
    after: number,
  ): Promise<HelpdeskChatMessageView[]> {
    const chat = await this.repo.findChatByAdviserId(this.db, principal.userId);
    if (!chat) return [];

    await this.repo.markAdviserRead(this.db, chat.id, new Date());
    const rows = await this.repo.listMessages(this.db, chat.id, after);
    return rows.map((r) => toChatMessageView(r, principal.userId, 'ADVISER'));
  }

  async postAdviserMessage(
    principal: AuthPrincipal,
    input: HelpdeskChatMessageCreateInput,
  ): Promise<HelpdeskChatMessageView> {
    const now = new Date();
    const msg = await this.db.transaction(async (tx) => {
      const chat = await this.repo.getOrCreateChat(tx, principal.userId, now);
      const inserted = await this.repo.insertMessage(tx, {
        chatId: chat.id,
        authorUserId: principal.userId,
        body: input.body,
        helpScreenKey: input.helpScreenKey ?? null,
        now,
      });
      await this.repo.updateChatAfterMessage(tx, chat.id, {
        lastMessageAt: now,
        adviserLastReadAt: now,
      });
      return inserted;
    });

    const adminIds = await this.repo.findActiveAdminIds(this.db);
    await Promise.all(
      adminIds.map((adminId) =>
        this.notifications.notify(adminId, NotificationKind.HELPDESK_CHAT_NEW_MESSAGE, {
          adviserId: principal.userId,
          adviserName: msg.authorFullName,
          preview: input.body.slice(0, 80),
        }),
      ),
    );

    return toChatMessageView(msg, principal.userId, 'ADVISER');
  }

  listForAdmin(): Promise<HelpdeskAdminChatListItemView[]> {
    return this.repo.listChatsForAdmin(this.db);
  }

  async getForAdmin(adviserId: number): Promise<HelpdeskChatView> {
    const chat = await this.repo.findChatByAdviserId(this.db, adviserId);
    if (!chat) throw new AppError(ErrorCode.NOT_FOUND);

    await this.repo.markAdminRead(this.db, chat.id, new Date());
    const rows = await this.repo.listMessages(this.db, chat.id);
    return {
      messages: rows.map((r) => toChatMessageView(r, adviserId, 'ADMIN')),
    };
  }

  async messagesAfterForAdmin(
    adviserId: number,
    after: number,
  ): Promise<HelpdeskChatMessageView[]> {
    const chat = await this.repo.findChatByAdviserId(this.db, adviserId);
    if (!chat) throw new AppError(ErrorCode.NOT_FOUND);

    await this.repo.markAdminRead(this.db, chat.id, new Date());
    const rows = await this.repo.listMessages(this.db, chat.id, after);
    return rows.map((r) => toChatMessageView(r, adviserId, 'ADMIN'));
  }

  async postSupportMessage(
    admin: AuthPrincipal,
    adviserId: number,
    body: string,
  ): Promise<HelpdeskChatMessageView> {
    const chat = await this.repo.findChatByAdviserId(this.db, adviserId);
    if (!chat) throw new AppError(ErrorCode.NOT_FOUND);

    const now = new Date();
    const msg = await this.db.transaction(async (tx) => {
      const inserted = await this.repo.insertMessage(tx, {
        chatId: chat.id,
        authorUserId: admin.userId,
        body,
        helpScreenKey: null,
        now,
      });
      await this.repo.updateChatAfterMessage(tx, chat.id, {
        lastMessageAt: now,
        adminLastReadAt: now,
      });
      return inserted;
    });

    await this.notifications.notify(adviserId, NotificationKind.HELPDESK_CHAT_REPLY, {
      preview: body.slice(0, 80),
    });

    return toChatMessageView(msg, adviserId, 'ADMIN');
  }
}
