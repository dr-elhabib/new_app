import { date, index, integer, pgTable, serial, timestamp, varchar } from 'drizzle-orm/pg-core';
import { timestamps } from './columns';
import { users } from './core';

export const subscriptions = pgTable(
  'subscriptions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    plan: varchar('plan', { length: 20 }).notNull(), // 'TRIAL' | 'ANNUAL'
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on').notNull(),
    reminderSentAt: timestamp('reminder_sent_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index('subscriptions_user_idx').on(t.userId)],
);
