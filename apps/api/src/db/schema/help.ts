import { index, pgTable, serial, text, timestamp, varchar } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

/** Help articles (2.28): one per screen key (contextual "?"), plus free-standing FAQ entries. */
export const helpArticles = pgTable(
  'help_articles',
  {
    id: serial('id').primaryKey(),
    /** null for general articles; unique per screen. */
    screenKey: varchar('screen_key', { length: 60 }).unique(),
    slug: varchar('slug', { length: 80 }).notNull().unique(),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    bodyMd: text('body_md').notNull(),
    category: varchar('category', { length: 40 }).notNull(),
    keywords: text('keywords').array().notNull().default(sql`'{}'::text[]`),
    supportUrl: varchar('support_url', { length: 500 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('help_articles_category_idx').on(t.category)],
);
