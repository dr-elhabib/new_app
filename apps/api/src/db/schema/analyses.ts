import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  timestamp,
  unique,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import type {
  AnalysisCardDataset,
  AnalysisCode,
  Condition,
  PastSchoolingResult,
  ResolvedRule,
  RuleTarget,
  SchoolType,
  Term,
  TermAnalysisResult,
  TermKey,
} from '@oriachad/shared';
import { diagnoses } from './casework';
import { timestamps } from './columns';
import { schoolYears, users } from './core';

/**
 * Analysis rules (2.26, extended in 3.1): average-band conditions, combined with
 * AND / OR, each rule leading to one diagnosis of the catalogue.
 */
export const analysisRules = pgTable(
  'analysis_rules',
  {
    id: serial('id').primaryKey(),
    analysis: varchar('analysis', { length: 30 }).$type<AnalysisCode>().notNull(),
    schoolType: varchar('school_type', { length: 12 }).$type<SchoolType | 'ALL'>().notNull(),
    target: varchar('target', { length: 12 }).$type<RuleTarget>().notNull(),
    combine: varchar('combine', { length: 3 }).$type<'AND' | 'OR'>().notNull(),
    conditions: jsonb('conditions').$type<Condition[]>().notNull(),
    diagnosisId: integer('diagnosis_id')
      .notNull()
      .references(() => diagnoses.id, { onDelete: 'restrict' }),
    proposeGroup: boolean('propose_group').notNull().default(false),
    /** Level codes the rule is limited to (D9); empty = every level. */
    levelCodes: jsonb('level_codes').$type<string[]>().notNull().default([]),
    /** Stream codes the rule is limited to (secondary); empty = every stream. */
    streamCodes: jsonb('stream_codes').$type<string[]>().notNull().default([]),
    position: integer('position').notNull().default(0),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('analysis_rules_analysis_type_idx').on(t.analysis, t.schoolType),
    index('analysis_rules_diagnosis_idx').on(t.diagnosisId),
  ],
);

/**
 * Per-adviser, per-school-year cached analysis-cards dataset. One row per
 * (adviser, school year); the payload is recomputed and overwritten.
 */
export const analysisCardSnapshots = pgTable(
  'analysis_card_snapshots',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    computedAt: timestamp('computed_at', { withTimezone: true }).notNull(),
    payload: jsonb('payload').$type<AnalysisCardDataset>().notNull(),
  },
  (t) => [uniqueIndex('analysis_card_snapshots_adviser_year_uq').on(t.adviserId, t.schoolYearId)],
);

/** Payload of a stored past-schooling run: the full result plus the resolved rules the accept/plan actions need. */
export interface PastSchoolingSnapshotPayload {
  result: PastSchoolingResult;
  resolved: ResolvedRule[];
}

/**
 * Per-adviser, per-school-year cached past-schooling run (3.4). One row per
 * (adviser, school year); the payload is recomputed and overwritten on re-run.
 */
export const pastSchoolingSnapshots = pgTable(
  'past_schooling_snapshots',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    computedAt: timestamp('computed_at', { withTimezone: true }).notNull(),
    payload: jsonb('payload').$type<PastSchoolingSnapshotPayload>().notNull(),
  },
  (t) => [uniqueIndex('past_schooling_snapshots_adviser_year_uq').on(t.adviserId, t.schoolYearId)],
);

/**
 * Unified per-adviser, per-school-year completion record for analyses (auto-step engine).
 * `term` is nullable for year-level analyses (e.g., PAST_SCHOOLING) and set for term-scoped ones.
 */
export const analysisCompletions = pgTable(
  'analysis_completions',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    analysisCode: varchar('analysis_code', { length: 40 }).$type<AnalysisCode>().notNull(),
    term: varchar('term', { length: 10 }).$type<Term>(),
    completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('analysis_completions_adviser_year_code_term_uq')
      .on(t.adviserId, t.schoolYearId, t.analysisCode, t.term)
      .nullsNotDistinct(),
  ],
);

/** Payload of a saved term analysis: the result plus the rules its actions (group, interview) need. */
export interface TermAnalysisSnapshotPayload {
  result: TermAnalysisResult;
  resolved: ResolvedRule[];
}

/**
 * The saved term analysis (task 3.4): the latest "Save result" per (adviser, school
 * year, term), with the grades version it was computed from for the "stale" notice.
 */
export const termAnalysisSnapshots = pgTable(
  'term_analysis_snapshots',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    term: varchar('term', { length: 10 }).$type<TermKey>().notNull(),
    savedAt: timestamp('saved_at', { withTimezone: true }).notNull(),
    gradesVersion: timestamp('grades_version', { withTimezone: true }),
    payload: jsonb('payload').$type<TermAnalysisSnapshotPayload>().notNull(),
  },
  (t) => [uniqueIndex('term_analysis_snapshots_adviser_year_term_uq').on(t.adviserId, t.schoolYearId, t.term)],
);

/** Append-only log of every "Save result" per (adviser, school year, term) for history & diff (D5). */
export const termAnalysisSnapshotHistory = pgTable(
  'term_analysis_snapshot_history',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    term: varchar('term', { length: 10 }).$type<TermKey>().notNull(),
    savedAt: timestamp('saved_at', { withTimezone: true }).notNull(),
    gradesVersion: timestamp('grades_version', { withTimezone: true }),
    payload: jsonb('payload').$type<TermAnalysisSnapshotPayload>().notNull(),
  },
  (t) => [index('term_analysis_snapshot_history_lookup_idx').on(t.adviserId, t.schoolYearId, t.term, t.savedAt)],
);
