import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import { schoolYears, users } from './core';
import { termEnum } from './enums';

/** In-app notifications for background job completion, mentions, etc. */
export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: varchar('kind', { length: 40 }).notNull(),
    payload: jsonb('payload').notNull().default({}),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('notifications_user_read_idx').on(t.userId, t.readAt)],
);

/**
 * An analysis calculation run. Results are written inside a single transaction;
 * at most one run per (adviser, year, analysis, term) can be QUEUED or RUNNING at a time.
 */
export const runs = pgTable(
  'runs',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    analysisCode: varchar('analysis_code', { length: 20 }).notNull(),
    term: termEnum('term'),
    status: varchar('status', { length: 12 }).notNull(),
    progress: smallint('progress').notNull().default(0),
    inputs: jsonb('inputs').notNull(),
    warnings: jsonb('warnings').notNull().default([]),
    results: jsonb('results'),
    error: text('error'),
    queuedAt: timestamp('queued_at', { withTimezone: true }).notNull().defaultNow(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('runs_one_active')
      .on(t.adviserId, t.schoolYearId, t.analysisCode, sql`coalesce(${t.term}::text, '-')`)
      .where(sql`${t.status} in ('QUEUED', 'RUNNING')`),
  ],
);

