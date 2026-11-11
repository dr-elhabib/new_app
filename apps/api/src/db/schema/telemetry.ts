import {
  bigserial,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';
import { users } from './core';

/**
 * Anonymised system usage events (1.14). Counted in aggregate for product insights.
 */
export const usageEvents = pgTable(
  'usage_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    event: varchar('event', { length: 60 }).notNull(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    meta: jsonb('meta').notNull().default({}),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('usage_events_event_at_idx').on(t.event, t.at)],
);

/**
 * Logged server and client crashes (status >= 500 or uncaught React errors).
 * Sensitive fields (headers, bodies, cookies) are NEVER stored here.
 */
export const errorEvents = pgTable('error_events', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  source: varchar('source', { length: 10 }).notNull(), // 'api' | 'web'
  route: varchar('route', { length: 200 }),
  method: varchar('method', { length: 10 }),
  status: integer('status'),
  code: varchar('code', { length: 40 }),
  message: text('message'),
  stack: text('stack'),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  requestId: varchar('request_id', { length: 36 }),
});
