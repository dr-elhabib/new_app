import {
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import type {
  HandledState,
  ProgressiveDraftStatus,
  ProgressiveNoteView,
  ProgressiveOrientationInput,
  ProgressiveOrientationResult,
  ProgressiveStation,
} from '@oriachad/shared';
import { schoolYears, users } from './core';
import { students } from './students';

/** Working progressive-orientation draft per (adviser, school year, station). */
export const progressiveOrientationDrafts = pgTable(
  'progressive_orientation_drafts',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    station: varchar('station', { length: 10 }).$type<ProgressiveStation>().notNull(),
    status: varchar('status', { length: 10 })
      .$type<ProgressiveDraftStatus>()
      .notNull()
      .default('DRAFT'),
    version: integer('version').notNull().default(1),
    inputsVersion: timestamp('inputs_version', { withTimezone: true }).notNull(),
    generatedAt: timestamp('generated_at', { withTimezone: true }).notNull(),
    finalizedAt: timestamp('finalized_at', { withTimezone: true }),
    inputs: jsonb('inputs').$type<ProgressiveOrientationInput>().notNull(),
    result: jsonb('result').$type<ProgressiveOrientationResult>().notNull(),
  },
  (t) => [
    uniqueIndex('progressive_orientation_drafts_adviser_year_station_uq').on(
      t.adviserId,
      t.schoolYearId,
      t.station,
    ),
  ],
);

/** Adviser observation per student on a progressive-orientation draft. */
export const progressiveOrientationNotes = pgTable(
  'progressive_orientation_notes',
  {
    id: serial('id').primaryKey(),
    draftId: integer('draft_id')
      .notNull()
      .references(() => progressiveOrientationDrafts.id, { onDelete: 'cascade' }),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    noteAr: text('note_ar').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex('progressive_orientation_notes_draft_student_uq').on(t.draftId, t.studentId),
  ],
);

/** Append-only log of finalized progressive-orientation snapshots per (adviser, school year, station). */
export const progressiveOrientationHistory = pgTable(
  'progressive_orientation_history',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    station: varchar('station', { length: 10 }).$type<ProgressiveStation>().notNull(),
    draftId: integer('draft_id')
      .notNull()
      .references(() => progressiveOrientationDrafts.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    generatedAt: timestamp('generated_at', { withTimezone: true }).notNull(),
    finalizedAt: timestamp('finalized_at', { withTimezone: true }).notNull(),
    inputs: jsonb('inputs').$type<ProgressiveOrientationInput>().notNull(),
    result: jsonb('result').$type<ProgressiveOrientationResult>().notNull(),
    notes: jsonb('notes').$type<ProgressiveNoteView[]>().notNull(),
    handled: jsonb('handled').$type<Record<string, HandledState>>().notNull(),
  },
  (t) => [
    index('progressive_orientation_history_lookup_idx').on(
      t.adviserId,
      t.schoolYearId,
      t.station,
      t.finalizedAt,
    ),
  ],
);

export type ProgressiveOrientationDraftRow = typeof progressiveOrientationDrafts.$inferSelect;
export type NewProgressiveOrientationDraftRow = typeof progressiveOrientationDrafts.$inferInsert;
export type ProgressiveOrientationNoteRow = typeof progressiveOrientationNotes.$inferSelect;
export type NewProgressiveOrientationNoteRow = typeof progressiveOrientationNotes.$inferInsert;
export type ProgressiveOrientationHistoryRow = typeof progressiveOrientationHistory.$inferSelect;
export type NewProgressiveOrientationHistoryRow = typeof progressiveOrientationHistory.$inferInsert;
