import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  varchar,
} from 'drizzle-orm/pg-core';
import type { PublicationTarget, PublishReport, SchoolType, TimeType } from '@oriachad/shared';
import { timestamps } from './columns';
import { users } from './core';
import {
  tcCategories,
  referenceCardAudiences,
  referenceCardObjectives,
  referenceCardHumanTools,
  referenceCardDifficulties,
  referenceCardOfficialTexts,
  technicalCardAudiences,
  technicalCardObjectives,
  technicalCardHumanTools,
  technicalCardDifficulties,
  technicalCardOfficialTexts,
} from './card-lookups';

export const referenceCards = pgTable(
  'reference_cards',
  {
    id: serial('id').primaryKey(),
    code: varchar('code', { length: 30 }).notNull().unique(),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    category: varchar('category', { length: 40 }).notNull().default(''),
    categoryId: integer('category_id').references(() => tcCategories.id),
    audience: varchar('audience', { length: 20 }).$type<SchoolType | 'ALL'>().notNull(),
    timeType: varchar('time_type', { length: 20 })
      .$type<TimeType>()
      .notNull()
      .default('TEMPORARY'),
    isPermanent: boolean('is_permanent').notNull().default(false),
    materielToots: text('materiel_toots'),
    feedback: text('feedback'),
    image: varchar('image', { length: 500 }),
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

export const technicalCards = pgTable(
  'technical_cards',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id').notNull(),
    sourceCardId: integer('source_card_id').references(() => referenceCards.id, {
      onDelete: 'set null',
    }),
    sourceVersion: integer('source_version'),
    isModified: boolean('is_modified').notNull().default(false),
    origin: varchar('origin', { length: 20 })
      .$type<'REFERENCE' | 'CLONE' | 'OWN'>()
      .notNull(),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    category: varchar('category', { length: 40 }).notNull().default(''),
    categoryId: integer('category_id').references(() => tcCategories.id),
    timeType: varchar('time_type', { length: 20 })
      .$type<TimeType>()
      .notNull()
      .default('TEMPORARY'),
    isPermanent: boolean('is_permanent').notNull().default(false),
    materielToots: text('materiel_toots'),
    feedback: text('feedback'),
    image: varchar('image', { length: 500 }),
    plannedStart: varchar('planned_start', { length: 10 }),
    plannedEnd: varchar('planned_end', { length: 10 }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('technical_cards_adviser_year_idx').on(t.adviserId, t.schoolYearId),
    index('technical_cards_source_idx').on(t.sourceCardId),
  ],
);

export const technicalCardSteps = pgTable(
  'technical_card_steps',
  {
    id: serial('id').primaryKey(),
    technicalCardId: integer('technical_card_id')
      .notNull()
      .references(() => technicalCards.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    kind: varchar('kind', { length: 30 }).notNull(),
    target: varchar('target', { length: 200 }),
    dependsOnPositions: jsonb('depends_on_positions').$type<number[]>().notNull().default([]),
    origin: varchar('origin', { length: 20 })
      .$type<'REFERENCE' | 'OWN'>()
      .notNull()
      .default('REFERENCE'),
  },
  (t) => [
    unique('technical_card_steps_card_pos_idx').on(t.technicalCardId, t.position),
    index('technical_card_steps_card_idx').on(t.technicalCardId),
  ],
);

export const referenceCardsRelations = relations(referenceCards, ({ one, many }) => ({
  category: one(tcCategories, {
    fields: [referenceCards.categoryId],
    references: [tcCategories.id],
  }),
  steps: many(referenceCardSteps),
  publications: many(cardPublications),
  technicalCards: many(technicalCards),
  audiences: many(referenceCardAudiences),
  objectives: many(referenceCardObjectives),
  humanTools: many(referenceCardHumanTools),
  difficulties: many(referenceCardDifficulties),
  officialTexts: many(referenceCardOfficialTexts),
}));

export const referenceCardStepsRelations = relations(referenceCardSteps, ({ one }) => ({
  card: one(referenceCards, {
    fields: [referenceCardSteps.referenceCardId],
    references: [referenceCards.id],
  }),
}));

export const technicalCardsRelations = relations(technicalCards, ({ one, many }) => ({
  category: one(tcCategories, {
    fields: [technicalCards.categoryId],
    references: [tcCategories.id],
  }),
  adviser: one(users, {
    fields: [technicalCards.adviserId],
    references: [users.id],
  }),
  sourceCard: one(referenceCards, {
    fields: [technicalCards.sourceCardId],
    references: [referenceCards.id],
  }),
  steps: many(technicalCardSteps),
  audiences: many(technicalCardAudiences),
  objectives: many(technicalCardObjectives),
  humanTools: many(technicalCardHumanTools),
  difficulties: many(technicalCardDifficulties),
  officialTexts: many(technicalCardOfficialTexts),
}));

export const technicalCardStepsRelations = relations(technicalCardSteps, ({ one }) => ({
  card: one(technicalCards, {
    fields: [technicalCardSteps.technicalCardId],
    references: [technicalCards.id],
  }),
}));
