import { boolean, index, integer, jsonb, pgTable, serial, timestamp, varchar } from 'drizzle-orm/pg-core';
import type { AnalysisCode, Condition, RuleTarget, SchoolType } from '@oriachad/shared';
import { diagnoses } from './casework';
import { timestamps } from './columns';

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
    position: integer('position').notNull().default(0),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('analysis_rules_analysis_type_idx').on(t.analysis, t.schoolType),
    index('analysis_rules_diagnosis_idx').on(t.diagnosisId),
  ],
);
