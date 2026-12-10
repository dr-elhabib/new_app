import { Inject, Injectable } from '@nestjs/common';
import {
  HELPDESK_SUPPORT_SIGNATURE_AR,
  type HelpdeskAdminChatListItemView,
  type HelpdeskChatMessageView,
  UserRole,
} from '@oriachad/shared';
import { and, desc, eq, gt, inArray } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  establishments,
  helpdeskChatMessages,
  helpdeskChats,
  users,
} from '../db/schema/index';
import type { HelpdeskViewer } from './reports.repository';

export type HelpdeskChatRow = typeof helpdeskChats.$inferSelect;
export type HelpdeskChatMessageRow = typeof helpdeskChatMessages.$inferSelect;

export interface ChatMessageWithAuthor {
  message: HelpdeskChatMessageRow;
  authorFullName: string;
}

export function toChatMessageView(
  row: ChatMessageWithAuthor,
  adviserUserId: number,
  viewer: HelpdeskViewer,
): HelpdeskChatMessageView {
  const isAdviser = row.message.authorUserId === adviserUserId;
  return {
    id: row.message.id,
    body: row.message.body,
    createdAt: row.message.createdAt.toISOString(),
    author: isAdviser ? 'ADVISER' : 'SUPPORT',
    authorName:
      !isAdviser && viewer === 'ADVISER' ? HELPDESK_SUPPORT_SIGNATURE_AR : row.authorFullName,
    helpScreenKey: row.message.helpScreenKey,
  };
}

@Injectable()
export class HelpdeskChatRepository {
  constructor(@Inject(DB) readonly executor: Database) {}

  async findActiveAdminIds(executor: Executor): Promise<number[]> {
    const rows = await executor
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, UserRole.ADMIN), eq(users.status, 'ACTIVE')));
    return rows.map((r) => r.id);
  }

  async findChatByAdviserId(
    executor: Executor,
    adviserUserId: number,
  ): Promise<HelpdeskChatRow | null> {
    const [row] = await executor
      .select()
      .from(helpdeskChats)
      .where(eq(helpdeskChats.adviserUserId, adviserUserId));
    return row ?? null;
  }

  async getOrCreateChat(
    executor: Executor,
    adviserUserId: number,
    now: Date,
  ): Promise<HelpdeskChatRow> {
    await executor
      .insert(helpdeskChats)
      .values({
        adviserUserId,
        lastMessageAt: now,
        adviserLastReadAt: now,
      })
      .onConflictDoNothing({ target: helpdeskChats.adviserUserId });

    const chat = await this.findChatByAdviserId(executor, adviserUserId);
    if (!chat) throw new Error('Failed to get or create helpdesk chat');
    return chat;
  }

  async listMessages(
    executor: Executor,
    chatId: number,
    afterId = 0,
  ): Promise<ChatMessageWithAuthor[]> {
    const rows = await executor
      .select({
        message: helpdeskChatMessages,
        authorFullName: users.fullName,
      })
      .from(helpdeskChatMessages)
      .innerJoin(users, eq(helpdeskChatMessages.authorUserId, users.id))
      .where(
        and(
          eq(helpdeskChatMessages.chatId, chatId),
          afterId > 0 ? gt(helpdeskChatMessages.id, afterId) : undefined,
        ),
      )
      .orderBy(helpdeskChatMessages.id);

    return rows.map((r) => ({
      message: r.message,
      authorFullName: r.authorFullName,
    }));
  }

  async insertMessage(
    executor: Executor,
    data: {
      chatId: number;
      authorUserId: number;
      body: string;
      helpScreenKey: string | null;
      now: Date;
    },
  ): Promise<ChatMessageWithAuthor> {
    const [msg] = await executor
      .insert(helpdeskChatMessages)
      .values({
        chatId: data.chatId,
        authorUserId: data.authorUserId,
        body: data.body,
        helpScreenKey: data.helpScreenKey,
        createdAt: data.now,
      })
      .returning();
    if (!msg) throw new Error('Failed to insert chat message');

    const [user] = await executor
      .select({ fullName: users.fullName })
      .from(users)
      .where(eq(users.id, data.authorUserId));

    return { message: msg, authorFullName: user?.fullName ?? '' };
  }

  async updateChatAfterMessage(
    executor: Executor,
    chatId: number,
    patch: {
      lastMessageAt: Date;
      adviserLastReadAt?: Date;
      adminLastReadAt?: Date;
    },
  ): Promise<void> {
    await executor
      .update(helpdeskChats)
      .set({
        lastMessageAt: patch.lastMessageAt,
        ...(patch.adviserLastReadAt !== undefined
          ? { adviserLastReadAt: patch.adviserLastReadAt }
          : {}),
        ...(patch.adminLastReadAt !== undefined
          ? { adminLastReadAt: patch.adminLastReadAt }
          : {}),
      })
      .where(eq(helpdeskChats.id, chatId));
  }

  async markAdviserRead(executor: Executor, chatId: number, now: Date): Promise<void> {
    await executor
      .update(helpdeskChats)
      .set({ adviserLastReadAt: now })
      .where(eq(helpdeskChats.id, chatId));
  }

  async markAdminRead(executor: Executor, chatId: number, now: Date): Promise<void> {
    await executor
      .update(helpdeskChats)
      .set({ adminLastReadAt: now })
      .where(eq(helpdeskChats.id, chatId));
  }

  async listChatsForAdmin(executor: Executor): Promise<HelpdeskAdminChatListItemView[]> {
    const chats = await executor
      .select({
        chat: helpdeskChats,
        adviserName: users.fullName,
        establishmentName: establishments.name,
      })
      .from(helpdeskChats)
      .innerJoin(users, eq(helpdeskChats.adviserUserId, users.id))
      .leftJoin(establishments, eq(users.establishmentId, establishments.id))
      .orderBy(desc(helpdeskChats.lastMessageAt));

    if (chats.length === 0) return [];

    const chatIds = chats.map((c) => c.chat.id);
    const messages = await executor
      .select()
      .from(helpdeskChatMessages)
      .where(inArray(helpdeskChatMessages.chatId, chatIds))
      .orderBy(desc(helpdeskChatMessages.id));

    const lastMessageByChat = new Map<number, HelpdeskChatMessageRow>();
    const hasUnreadAdviserMsg = new Set<number>();
    const chatById = new Map(chats.map((c) => [c.chat.id, c.chat]));

    for (const msg of messages) {
      if (!lastMessageByChat.has(msg.chatId)) {
        lastMessageByChat.set(msg.chatId, msg);
      }
      const chat = chatById.get(msg.chatId);
      if (!chat) continue;
      if (msg.authorUserId === chat.adviserUserId) {
        if (!chat.adminLastReadAt || msg.createdAt > chat.adminLastReadAt) {
          hasUnreadAdviserMsg.add(chat.id);
        }
      }
    }

    return chats.map((row) => {
      const lastMsg = lastMessageByChat.get(row.chat.id);
      return {
        adviserId: row.chat.adviserUserId,
        adviserName: row.adviserName,
        establishmentName: row.establishmentName ?? null,
        lastMessageAt: row.chat.lastMessageAt.toISOString(),
        lastMessagePreview: lastMsg ? lastMsg.body.slice(0, 120) : '',
        unread: row.chat.adminLastReadAt === null || hasUnreadAdviserMsg.has(row.chat.id),
      };
    });
  }
}
