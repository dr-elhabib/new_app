import {
  type AnyPgColumn,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';
import type {
  DevTodoEventType,
  DevTodoPriority,
  DevTodoStatus,
  DevTodoType,
} from '@oriachad/shared';
import { timestamps } from './columns';
import { users } from './core';
import { files } from './files';

/** Development cycle items (features and bugs) tracked by admins. */
export const devTodos = pgTable(
  'dev_todos',
  {
    id: serial('id').primaryKey(),
    title: varchar('title', { length: 200 }).notNull(),
    description: text('description'),
    type: varchar('type', { length: 20 }).$type<DevTodoType>().notNull(),
    status: varchar('status', { length: 20 }).$type<DevTodoStatus>().notNull(),
    priority: varchar('priority', { length: 20 })
      .$type<DevTodoPriority>()
      .notNull()
      .default('medium'),
    parentTodoId: integer('parent_todo_id').references((): AnyPgColumn => devTodos.id, {
      onDelete: 'set null',
    }),
    createdByUserId: integer('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    reportedAt: timestamp('reported_at', { withTimezone: true }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('dev_todos_status_priority_idx').on(t.status, t.priority),
    index('dev_todos_type_status_idx').on(t.type, t.status),
    index('dev_todos_parent_todo_idx').on(t.parentTodoId),
  ],
);

/** Append-only lifecycle events and spawned-bug links for dev todos. */
export const devTodoEvents = pgTable(
  'dev_todo_events',
  {
    id: serial('id').primaryKey(),
    todoId: integer('todo_id')
      .notNull()
      .references(() => devTodos.id, { onDelete: 'cascade' }),
    eventType: varchar('event_type', { length: 30 }).$type<DevTodoEventType>().notNull(),
    fromStatus: varchar('from_status', { length: 20 }).$type<DevTodoStatus>(),
    toStatus: varchar('to_status', { length: 20 }).$type<DevTodoStatus>(),
    relatedTodoId: integer('related_todo_id').references(() => devTodos.id, {
      onDelete: 'set null',
    }),
    note: text('note'),
    actorUserId: integer('actor_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('dev_todo_events_todo_created_idx').on(t.todoId, t.createdAt)],
);

/** Discussion comments left by admins on a dev-todo item. */
export const devTodoComments = pgTable(
  'dev_todo_comments',
  {
    id: serial('id').primaryKey(),
    todoId: integer('todo_id')
      .notNull()
      .references(() => devTodos.id, { onDelete: 'cascade' }),
    authorUserId: integer('author_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('dev_todo_comments_todo_created_idx').on(t.todoId, t.createdAt)],
);

/** File attachments linked to a dev-todo item. */
export const devTodoAttachments = pgTable(
  'dev_todo_attachments',
  {
    id: serial('id').primaryKey(),
    todoId: integer('todo_id')
      .notNull()
      .references(() => devTodos.id, { onDelete: 'cascade' }),
    fileId: integer('file_id')
      .notNull()
      .references(() => files.id, { onDelete: 'cascade' }),
    uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('dev_todo_attachments_todo_created_idx').on(t.todoId, t.createdAt)],
);
