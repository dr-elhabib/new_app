import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';
import { timestamps } from './columns';
import { diagnoses } from './casework';
import { users } from './core';

// ── Standalone resource tables ──────────────────────────────────────

export const supportStudents = pgTable('support_students', {
  id: serial('id').primaryKey(),
  nameAr: varchar('name_ar', { length: 255 }).notNull(),
  url: text('url'),
  fileName: varchar('file_name', { length: 255 }),
  fileType: varchar('file_type', { length: 50 }),
  description: text('description'),
  sec1Title: varchar('sec1_title', { length: 150 }),
  sec1Desc: text('sec1_desc'),
  sec2Title: varchar('sec2_title', { length: 150 }),
  sec2Desc: text('sec2_desc'),
  notice: text('notice'),
  adviserId: integer('adviser_id').references(() => users.id, { onDelete: 'cascade' }),
  isPublished: boolean('is_published').notNull().default(true),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  ...timestamps,
});

export const supportCounselors = pgTable('support_counselors', {
  id: serial('id').primaryKey(),
  nameAr: varchar('name_ar', { length: 255 }).notNull(),
  url: text('url'),
  fileName: varchar('file_name', { length: 255 }),
  fileType: varchar('file_type', { length: 50 }),
  description: text('description'),
  sec1Title: varchar('sec1_title', { length: 150 }),
  sec1Desc: text('sec1_desc'),
  sec2Title: varchar('sec2_title', { length: 150 }),
  sec2Desc: text('sec2_desc'),
  notice: text('notice'),
  adviserId: integer('adviser_id').references(() => users.id, { onDelete: 'cascade' }),
  isPublished: boolean('is_published').notNull().default(true),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  ...timestamps,
});

export const requiredProcedures = pgTable('required_procedures', {
  id: serial('id').primaryKey(),
  nameAr: varchar('name_ar', { length: 255 }).notNull(),
  badge: varchar('badge', { length: 100 }),
  description: text('description'),
  party: varchar('party', { length: 150 }),
  timing: varchar('timing', { length: 100 }),
  registry: varchar('registry', { length: 150 }),
  steps: jsonb('steps').$type<string[]>().default([]),
  notice: text('notice'),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  ...timestamps,
});

export const directionSheds = pgTable('direction_sheds', {
  id: serial('id').primaryKey(),
  nameAr: varchar('name_ar', { length: 255 }).notNull(),
  badge: varchar('badge', { length: 100 }),
  badgeSub: varchar('badge_sub', { length: 255 }),
  description: text('description'),
  goal: varchar('goal', { length: 150 }),
  method: varchar('method', { length: 150 }),
  tool: varchar('tool', { length: 150 }),
  axesTitle: varchar('axes_title', { length: 150 }),
  axes: jsonb('axes').$type<string[]>().default([]),
  tip: text('tip'),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  ...timestamps,
});

export const diagnosisCategories = pgTable('diagnosis_categories', {
  id: serial('id').primaryKey(),
  nameAr: varchar('name_ar', { length: 100 }).notNull(),
  description: text('description'),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  ...timestamps,
});

// ── Join tables (many-to-many with diagnoses) ───────────────────────

export const diagnosisSupportStudents = pgTable(
  'diagnosis_support_students',
  {
    diagnosisId: integer('diagnosis_id')
      .notNull()
      .references(() => diagnoses.id, { onDelete: 'cascade' }),
    supportStudentId: integer('support_student_id')
      .notNull()
      .references(() => supportStudents.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.diagnosisId, t.supportStudentId] }),
    index('diag_sup_student_diag_idx').on(t.diagnosisId),
  ],
);

export const diagnosisSupportCounselors = pgTable(
  'diagnosis_support_counselors',
  {
    diagnosisId: integer('diagnosis_id')
      .notNull()
      .references(() => diagnoses.id, { onDelete: 'cascade' }),
    supportCounselorId: integer('support_counselor_id')
      .notNull()
      .references(() => supportCounselors.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.diagnosisId, t.supportCounselorId] }),
    index('diag_sup_counselor_diag_idx').on(t.diagnosisId),
  ],
);

export const diagnosisRequiredProcedures = pgTable(
  'diagnosis_required_procedures',
  {
    diagnosisId: integer('diagnosis_id')
      .notNull()
      .references(() => diagnoses.id, { onDelete: 'cascade' }),
    requiredProcedureId: integer('required_procedure_id')
      .notNull()
      .references(() => requiredProcedures.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.diagnosisId, t.requiredProcedureId] }),
    index('diag_req_proc_diag_idx').on(t.diagnosisId),
  ],
);

export const diagnosisDirectionSheds = pgTable(
  'diagnosis_direction_sheds',
  {
    diagnosisId: integer('diagnosis_id')
      .notNull()
      .references(() => diagnoses.id, { onDelete: 'cascade' }),
    directionShedId: integer('direction_shed_id')
      .notNull()
      .references(() => directionSheds.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.diagnosisId, t.directionShedId] }),
    index('diag_dir_shed_diag_idx').on(t.diagnosisId),
  ],
);

// ── Relations ───────────────────────────────────────────────────────

export const supportStudentsRelations = relations(supportStudents, ({ many }) => ({
  diagnoses: many(diagnosisSupportStudents),
}));

export const supportCounselorsRelations = relations(supportCounselors, ({ many }) => ({
  diagnoses: many(diagnosisSupportCounselors),
}));

export const requiredProceduresRelations = relations(requiredProcedures, ({ many }) => ({
  diagnoses: many(diagnosisRequiredProcedures),
}));

export const directionShedsRelations = relations(directionSheds, ({ many }) => ({
  diagnoses: many(diagnosisDirectionSheds),
}));

export const diagnosisSupportStudentsRelations = relations(diagnosisSupportStudents, ({ one }) => ({
  diagnosis: one(diagnoses, {
    fields: [diagnosisSupportStudents.diagnosisId],
    references: [diagnoses.id],
  }),
  supportStudent: one(supportStudents, {
    fields: [diagnosisSupportStudents.supportStudentId],
    references: [supportStudents.id],
  }),
}));

export const diagnosisSupportCounselorsRelations = relations(diagnosisSupportCounselors, ({ one }) => ({
  diagnosis: one(diagnoses, {
    fields: [diagnosisSupportCounselors.diagnosisId],
    references: [diagnoses.id],
  }),
  supportCounselor: one(supportCounselors, {
    fields: [diagnosisSupportCounselors.supportCounselorId],
    references: [supportCounselors.id],
  }),
}));

export const diagnosisRequiredProceduresRelations = relations(diagnosisRequiredProcedures, ({ one }) => ({
  diagnosis: one(diagnoses, {
    fields: [diagnosisRequiredProcedures.diagnosisId],
    references: [diagnoses.id],
  }),
  requiredProcedure: one(requiredProcedures, {
    fields: [diagnosisRequiredProcedures.requiredProcedureId],
    references: [requiredProcedures.id],
  }),
}));

export const diagnosisDirectionShedsRelations = relations(diagnosisDirectionSheds, ({ one }) => ({
  diagnosis: one(diagnoses, {
    fields: [diagnosisDirectionSheds.diagnosisId],
    references: [diagnoses.id],
  }),
  directionShed: one(directionSheds, {
    fields: [diagnosisDirectionSheds.directionShedId],
    references: [directionSheds.id],
  }),
}));
