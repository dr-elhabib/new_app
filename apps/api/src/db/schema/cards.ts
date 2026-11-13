import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  timestamp,
  unique,
  varchar,
} from 'drizzle-orm/pg-core';
import type { PublicationTarget, PublishReport, SchoolType } from '@oriachad/shared';
import { timestamps } from './columns';
import { users } from './core';

export const referenceCards = pgTable(
  'reference_cards',
  {
    id: serial('id').primaryKey(),
    code: varchar('code', { length: 30 }).notNull().unique(),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    category: varchar('category', { length: 40 }).notNull(),
    audience: varchar('audience', { length: 20 }).$type<SchoolType | 'ALL'>().notNull(),
    isPermanent: boolean('is_permanent').notNull().default(false),
    defaultStartOffsetDays: integer('default_start_offset_days').notNull().default(0),
    defaultDurationDays: integer('default_duration_days').notNull().default(7),
    version: integer('version').notNull().default(1),
    publishedVersion: integer('published_version'),
    changelog: jsonb('changelog')
      .$type<Array<{ version: number; noteAr: string; at: string }>>()
      .notNull()
      .default([]),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index('reference_cards_category_idx').on(t.category)],
);

export const referenceCardSteps = pgTable(
  'reference_card_steps',
  {
    id: serial('id').primaryKey(),
    referenceCardId: integer('reference_card_id')
      .notNull()
      .references(() => referenceCards.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    kind: varchar('kind', { length: 30 }).notNull(),
    target: varchar('target', { length: 200 }),
    dependsOnPositions: jsonb('depends_on_positions').$type<number[]>().notNull().default([]),
  },
  (t) => [
    unique('reference_card_steps_card_pos_idx').on(t.referenceCardId, t.position),
    index('reference_card_steps_card_idx').on(t.referenceCardId),
  ],
);

export const cardPublications = pgTable(
  'card_publications',
  {
    id: serial('id').primaryKey(),
    referenceCardId: integer('reference_card_id')
      .notNull()
      .references(() => referenceCards.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    target: jsonb('target').$type<PublicationTarget>().notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    publishedByUserId: integer('published_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    report: jsonb('report').$type<PublishReport>().notNull().default({
      copied: 0,
      notified: 0,
      skipped: 0,
    }),
  },
  (t) => [index('card_publications_card_idx').on(t.referenceCardId)],
);

export const referenceCardsRelations = relations(referenceCards, ({ many }) => ({
  steps: many(referenceCardSteps),
  publications: many(cardPublications),
}));

export const referenceCardStepsRelations = relations(referenceCardSteps, ({ one }) => ({
  card: one(referenceCards, {
    fields: [referenceCardSteps.referenceCardId],
    references: [referenceCards.id],
  }),
}));
