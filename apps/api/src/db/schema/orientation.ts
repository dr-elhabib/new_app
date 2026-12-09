import {
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import type {
  DesireChangeSource,
  DesireItemInput,
  PreOrientationInput,
  PreOrientationResult,
} from '@oriachad/shared';
import { schoolYears, users } from './core';
import { specialties, streams } from './curriculum';
import { students } from './students';
import { subjects } from './subjects';

export type OrientationOptionType = 'STREAM' | 'VOCATIONAL_EDUCATION' | 'VOCATIONAL_TRAINING';
export type OrientationStation = 'T1' | 'T1T2';
export type OrientationDraftStatus = 'DRAFT' | 'FINAL';
export type OrientationOverridePhase = 'PROPOSAL' | 'PLACEMENT' | 'STATUS';

/**
 * Catalogue of allowable orientation targets per (levelCode, sourceStreamCode).
 * Specialties replace their parent stream when a stream has specialties (TM, LE).
 */
export const orientationOptions = pgTable(
  'orientation_options',
  {
    id: serial('id').primaryKey(),
    levelCode: varchar('level_code', { length: 10 }).notNull(),
    sourceStreamCode: varchar('source_stream_code', { length: 10 }),
    type: varchar('type', { length: 30 }).$type<OrientationOptionType>().notNull(),
    targetStreamId: integer('target_stream_id').references(() => streams.id),
    targetSpecialtyId: integer('target_specialty_id').references(() => specialties.id),
    nameAr: varchar('name_ar', { length: 150 }).notNull(),
    orderIndex: integer('order_index').notNull().default(0),
  },
  (t) => [index('orientation_options_level_stream_idx').on(t.levelCode, t.sourceStreamCode)],
);

/**
 * Admin-configured profile for a STREAM orientation option (default admission threshold).
 * Vocational options do not have a profile.
 */
export const streamProfiles = pgTable('stream_profiles', {
  optionId: integer('option_id')
    .primaryKey()
    .references(() => orientationOptions.id, { onDelete: 'cascade' }),
  defaultThreshold: numeric('default_threshold', { precision: 5, scale: 2 }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** Key subjects and coefficients belonging to a stream profile. */
export const streamProfileSubjects = pgTable(
  'stream_profile_subjects',
  {
    id: serial('id').primaryKey(),
    optionId: integer('option_id')
      .notNull()
      .references(() => streamProfiles.optionId, { onDelete: 'cascade' }),
    subjectCode: varchar('subject_code', { length: 10 })
      .notNull()
      .references(() => subjects.code),
    coefficient: integer('coefficient').notNull(),
    threshold: numeric('threshold', { precision: 5, scale: 2 }),
  },
  (t) => [
    uniqueIndex('stream_profile_subjects_option_subject_uq').on(t.optionId, t.subjectCode),
  ],
);

/** Ranked student orientation wishes (desires) per adviser and school year. */
export const desires = pgTable(
  'desires',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    rank: integer('rank').notNull(),
    optionId: integer('option_id')
      .notNull()
      .references(() => orientationOptions.id),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex('desires_adviser_year_student_rank_uq').on(
      t.adviserId,
      t.schoolYearId,
      t.studentId,
      t.rank,
    ),
    uniqueIndex('desires_adviser_year_student_option_uq').on(
      t.adviserId,
      t.schoolYearId,
      t.studentId,
      t.optionId,
    ),
    index('desires_adviser_year_idx').on(t.adviserId, t.schoolYearId),
  ],
);

/** Append-only log of changes to a student's ranked orientation wishes. */
export const desireChanges = pgTable(
  'desire_changes',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow(),
    source: varchar('source', { length: 10 }).$type<DesireChangeSource>().notNull(),
    before: jsonb('before').$type<DesireItemInput[]>().notNull(),
    after: jsonb('after').$type<DesireItemInput[]>().notNull(),
    reasonAr: text('reason_ar'),
  },
  (t) => [
    index('desire_changes_lookup_idx').on(
      t.adviserId,
      t.schoolYearId,
      t.studentId,
      t.changedAt,
    ),
  ],
);

/** Per-adviser, per-school-year pre-orientation settings (seats, thresholds, repeat limits). */
export const orientationSettings = pgTable(
  'orientation_settings',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    body: jsonb('body').$type<Record<string, unknown>>().notNull(),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [uniqueIndex('orientation_settings_adviser_year_uq').on(t.adviserId, t.schoolYearId)],
);

/**
 * Working pre-orientation draft per (adviser, school year, station).
 * Stores frozen inputs and computed result with optimistic concurrency (`version`).
 */
export const orientationDrafts = pgTable(
  'orientation_drafts',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    station: varchar('station', { length: 10 }).$type<OrientationStation>().notNull(),
    status: varchar('status', { length: 10 })
      .$type<OrientationDraftStatus>()
      .notNull()
      .default('DRAFT'),
    version: integer('version').notNull().default(1),
    inputsVersion: timestamp('inputs_version', { withTimezone: true }).notNull(),
    generatedAt: timestamp('generated_at', { withTimezone: true }).notNull(),
    finalizedAt: timestamp('finalized_at', { withTimezone: true }),
    inputs: jsonb('inputs').$type<PreOrientationInput>().notNull(),
    result: jsonb('result').$type<PreOrientationResult>().notNull(),
  },
  (t) => [
    uniqueIndex('orientation_drafts_adviser_year_station_uq').on(
      t.adviserId,
      t.schoolYearId,
      t.station,
    ),
  ],
);

/**
 * Adviser manual overrides on a draft (PROPOSAL, PLACEMENT, or STATUS).
 * `optionId` is null for STATUS overrides.
 */
export const orientationOverrides = pgTable(
  'orientation_overrides',
  {
    id: serial('id').primaryKey(),
    draftId: integer('draft_id')
      .notNull()
      .references(() => orientationDrafts.id, { onDelete: 'cascade' }),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    phase: varchar('phase', { length: 15 }).$type<OrientationOverridePhase>().notNull(),
    optionId: integer('option_id').references(() => orientationOptions.id),
    reasonAr: text('reason_ar').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex('orientation_overrides_draft_student_phase_uq').on(
      t.draftId,
      t.studentId,
      t.phase,
    ),
  ],
);

/** Append-only log of finalized pre-orientation results per (adviser, school year, station). */
export const orientationDraftHistory = pgTable(
  'orientation_draft_history',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    station: varchar('station', { length: 10 }).$type<OrientationStation>().notNull(),
    draftId: integer('draft_id')
      .notNull()
      .references(() => orientationDrafts.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    generatedAt: timestamp('generated_at', { withTimezone: true }).notNull().defaultNow(),
    finalizedAt: timestamp('finalized_at', { withTimezone: true }).notNull(),
    inputs: jsonb('inputs').$type<PreOrientationInput>().notNull(),
    result: jsonb('result').$type<PreOrientationResult>().notNull(),
  },
  (t) => [
    index('orientation_draft_history_lookup_idx').on(
      t.adviserId,
      t.schoolYearId,
      t.station,
      t.finalizedAt,
    ),
  ],
);

export type OrientationOptionRow = typeof orientationOptions.$inferSelect;
export type NewOrientationOptionRow = typeof orientationOptions.$inferInsert;
export type StreamProfileRow = typeof streamProfiles.$inferSelect;
export type NewStreamProfileRow = typeof streamProfiles.$inferInsert;
export type StreamProfileSubjectRow = typeof streamProfileSubjects.$inferSelect;
export type NewStreamProfileSubjectRow = typeof streamProfileSubjects.$inferInsert;
export type DesireRow = typeof desires.$inferSelect;
export type NewDesireRow = typeof desires.$inferInsert;
export type OrientationSettingRow = typeof orientationSettings.$inferSelect;
export type NewOrientationSettingRow = typeof orientationSettings.$inferInsert;
export type OrientationDraftRow = typeof orientationDrafts.$inferSelect;
export type NewOrientationDraftRow = typeof orientationDrafts.$inferInsert;
export type OrientationOverrideRow = typeof orientationOverrides.$inferSelect;
export type NewOrientationOverrideRow = typeof orientationOverrides.$inferInsert;
export type OrientationDraftHistoryRow = typeof orientationDraftHistory.$inferSelect;
export type NewOrientationDraftHistoryRow = typeof orientationDraftHistory.$inferInsert;
