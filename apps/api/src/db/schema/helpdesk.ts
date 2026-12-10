import {
  index,
  integer,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';
import { timestamps } from './columns';
import { users } from './core';
import { devTodos } from './dev-todos';
import { captureLevelEnum, helpdeskReportStatusEnum } from './enums';
import { files } from './files';

/** Problem reports submitted by advisers with automatic screenshot + JSON snapshot. */
export const helpdeskReports = pgTable(
  'helpdesk_reports',
  {
    id: serial('id').primaryKey(),
    adviserUserId: integer('adviser_user_id')
      .notNull()
      .references(() => users.id),
    subject: varchar('subject', { length: 120 }).notNull(),
    description: text('description').notNull(),
    status: helpdeskReportStatusEnum('status').notNull().default('OPEN'),
    captureLevel: captureLevelEnum('capture_level').notNull(),
    screenshotFileId: integer('screenshot_file_id').references(() => files.id),
    snapshotFileId: integer('snapshot_file_id')
      .notNull()
      .references(() => files.id),
    route: varchar('route', { length: 200 }),
    helpScreenKey: varchar('help_screen_key', { length: 100 }),
    appVersion: varchar('app_version', { length: 40 }).notNull(),
    errorCodes: text('error_codes').array().notNull().default([]),
    devTodoId: integer('dev_todo_id').references(() => devTodos.id, {
      onDelete: 'set null',
    }),
    solvedAt: timestamp('solved_at', { withTimezone: true }),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }).notNull().defaultNow(),
    adviserLastReadAt: timestamp('adviser_last_read_at', { withTimezone: true }),
    adminLastReadAt: timestamp('admin_last_read_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('helpdesk_reports_adviser_last_msg_idx').on(t.adviserUserId, t.lastMessageAt),
    index('helpdesk_reports_status_archived_idx').on(t.status, t.archivedAt),
  ],
);

/** Messages in a helpdesk report thread (adviser or support admin). */
export const helpdeskReportMessages = pgTable(
  'helpdesk_report_messages',
  {
    id: serial('id').primaryKey(),
    reportId: integer('report_id')
      .notNull()
      .references(() => helpdeskReports.id, { onDelete: 'cascade' }),
    authorUserId: integer('author_user_id')
      .notNull()
      .references(() => users.id),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    emailedAt: timestamp('emailed_at', { withTimezone: true }),
  },
  (t) => [index('helpdesk_report_messages_report_id_idx').on(t.reportId, t.id)],
);

/** Image attachments on a helpdesk report message. */
export const helpdeskReportMessageFiles = pgTable(
  'helpdesk_report_message_files',
  {
    messageId: integer('message_id')
      .notNull()
      .references(() => helpdeskReportMessages.id, { onDelete: 'cascade' }),
    fileId: integer('file_id')
      .notNull()
      .references(() => files.id),
  },
  (t) => [primaryKey({ columns: [t.messageId, t.fileId] })],
);

/** One ongoing help chat per adviser. */
export const helpdeskChats = pgTable('helpdesk_chats', {
  id: serial('id').primaryKey(),
  adviserUserId: integer('adviser_user_id')
    .notNull()
    .unique()
    .references(() => users.id),
  lastMessageAt: timestamp('last_message_at', { withTimezone: true }).notNull().defaultNow(),
  adviserLastReadAt: timestamp('adviser_last_read_at', { withTimezone: true }),
  adminLastReadAt: timestamp('admin_last_read_at', { withTimezone: true }),
});

/** Messages in an adviser's help chat. */
export const helpdeskChatMessages = pgTable(
  'helpdesk_chat_messages',
  {
    id: serial('id').primaryKey(),
    chatId: integer('chat_id')
      .notNull()
      .references(() => helpdeskChats.id, { onDelete: 'cascade' }),
    authorUserId: integer('author_user_id')
      .notNull()
      .references(() => users.id),
    body: text('body').notNull(),
    helpScreenKey: varchar('help_screen_key', { length: 100 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    emailedAt: timestamp('emailed_at', { withTimezone: true }),
  },
  (t) => [index('helpdesk_chat_messages_chat_id_idx').on(t.chatId, t.id)],
);
