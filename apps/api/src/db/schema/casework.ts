import { relations } from 'drizzle-orm';
import {
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';
import type { DiagnosisSupport } from '@oriachad/shared';
import { timestamps } from './columns';
import { users } from './core';

export const diagnoses = pgTable(
  'diagnoses',
  {
    id: serial('id').primaryKey(),
    categoryAr: varchar('category_ar', { length: 100 }).notNull(),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    descriptionAr: text('description_ar'),
    supports: jsonb('supports').$type<DiagnosisSupport[]>().notNull().default([]),
    legalProcedures: jsonb('legal_procedures').$type<string[]>().notNull().default([]),
    directions: jsonb('directions').$type<string[]>().notNull().default([]),
    version: integer('version').notNull().default(1),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index('diagnoses_category_idx').on(t.categoryAr)],
);

export const adviserSupports = pgTable(
  'adviser_supports',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    diagnosisId: integer('diagnosis_id').references(() => diagnoses.id, {
      onDelete: 'cascade',
    }),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    bodyAr: text('body_ar').notNull(),
    suggestedAt: timestamp('suggested_at', { withTimezone: true }),
    suggestionStatus: varchar('suggestion_status', { length: 20 }).$type<
      'PENDING' | 'ACCEPTED' | 'DECLINED'
    >(),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('adviser_supports_adviser_idx').on(t.adviserId),
    index('adviser_supports_diagnosis_idx').on(t.diagnosisId),
    index('adviser_supports_suggestion_idx').on(t.suggestionStatus),
  ],
);

export const diagnosesRelations = relations(diagnoses, ({ many }) => ({
  adviserSupports: many(adviserSupports),
}));

export const adviserSupportsRelations = relations(adviserSupports, ({ one }) => ({
  diagnosis: one(diagnoses, {
    fields: [adviserSupports.diagnosisId],
    references: [diagnoses.id],
  }),
  adviser: one(users, {
    fields: [adviserSupports.adviserId],
    references: [users.id],
  }),
}));
