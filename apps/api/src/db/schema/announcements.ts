import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import { timestamps } from './columns';
import { users } from './core';

export const announcements = pgTable(
  'announcements',
  {
    id: serial('id').primaryKey(),
    titleAr: varchar('title_ar', { length: 200 }).notNull(),
    bodyMd: text('body_md').notNull(),
    kind: varchar('kind', { length: 20 }).notNull(),
    versionTag: varchar('version_tag', { length: 40 }),
    imageUrl: varchar('image_url', { length: 500 }),
    ctaLabel: varchar('cta_label', { length: 80 }),
    ctaHref: varchar('cta_href', { length: 500 }),
    targetPlan: varchar('target_plan', { length: 20 }).notNull().default('ALL'),
    priority: integer('priority').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    createdByUserId: integer('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [index('announcements_active_window_idx').on(t.isActive, t.startsAt, t.endsAt)],
);

export const announcementReads = pgTable(
  'announcement_reads',
  {
    id: serial('id').primaryKey(),
    announcementId: integer('announcement_id')
      .notNull()
      .references(() => announcements.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    readAt: timestamp('read_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('announcement_reads_unique_idx').on(t.announcementId, t.userId),
    index('announcement_reads_user_idx').on(t.userId),
  ],
);
