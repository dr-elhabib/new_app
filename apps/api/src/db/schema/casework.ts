import { relations, sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type {
  DiagnosisSnapshot,
  DiagnosisSupport,
  InterviewActivityLogItem,
  InterviewKind,
  InterviewOutcome,
  InterviewStatus,
  SelectedResourceIds,
} from '@oriachad/shared';
import { EMPTY_SELECTED_RESOURCE_IDS } from '@oriachad/shared';
import { timestamps } from './columns';
import { schoolYears, users } from './core';
import { diagnosisCategories } from './diagnosis-resources';
import { students } from './students';

export const diagnoses = pgTable(
  'diagnoses',
  {
    id: serial('id').primaryKey(),
    categoryId: integer('category_id').references(() => diagnosisCategories.id, {
      onDelete: 'set null',
    }),
    categoryAr: varchar('category_ar', { length: 100 }).notNull(),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    descriptionAr: text('description_ar'),
    supports: jsonb('supports').$type<DiagnosisSupport[]>().notNull().default([]),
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

/** A guidance group (2.25). `sourceRef` + `sourceRuleKey` keep one group per analysis rule (bug 3). */
export const guidanceGroups = pgTable(
  'guidance_groups',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    nameAr: varchar('name_ar', { length: 255 }).notNull(),
    diagnosisId: integer('diagnosis_id').references(() => diagnoses.id, { onDelete: 'set null' }),
    source: varchar('source', { length: 12 })
      .$type<'CLASS' | 'LIST' | 'DIAGNOSIS' | 'ANALYSIS'>()
      .notNull(),
    /** Which analysis result proposed it, e.g. "TCE002" or "TCE002:<snapshot id>" (3.5). */
    sourceRef: varchar('source_ref', { length: 60 }),
    sourceRuleKey: varchar('source_rule_key', { length: 60 }),
    description: text('description'),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('guidance_groups_adviser_year_idx').on(t.adviserId, t.schoolYearId),
    uniqueIndex('guidance_groups_one_per_rule')
      .on(t.adviserId, t.schoolYearId, t.sourceRef, t.sourceRuleKey)
      .where(sql`${t.sourceRef} is not null`),
  ],
);

export const guidanceGroupMembers = pgTable(
  'guidance_group_members',
  {
    groupId: integer('group_id')
      .notNull()
      .references(() => guidanceGroups.id, { onDelete: 'cascade' }),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.studentId] })],
);

/** A guidance follow-up (2.24): interviews linked over time, closed with a summary. */
export const followUps = pgTable(
  'follow_ups',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    number: integer('number').notNull().default(0),
    kind: varchar('kind', { length: 20 })
      .$type<'INDIVIDUAL' | 'GROUP'>()
      .notNull()
      .default('INDIVIDUAL'),
    studentId: integer('student_id').references(() => students.id, { onDelete: 'cascade' }),
    groupId: integer('group_id').references((): AnyPgColumn => guidanceGroups.id, { onDelete: 'set null' }),
    diagnosisId: integer('diagnosis_id').references(() => diagnoses.id, { onDelete: 'set null' }),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    description: text('description'),
    resourceUrl: text('resource_url'),
    openedOn: date('opened_on').notNull(),
    closedOn: date('closed_on'),
    closeSummary: text('close_summary'),
    status: varchar('status', { length: 12 })
      .$type<'OPEN' | 'RESOLVED' | 'REFERRED'>()
      .notNull()
      .default('OPEN'),
    lastActivityOn: date('last_activity_on').notNull(),
    inactivityNotifiedOn: date('inactivity_notified_on'),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('follow_ups_adviser_year_idx').on(t.adviserId, t.schoolYearId),
    index('follow_ups_student_idx').on(t.studentId),
    index('follow_ups_group_idx').on(t.groupId),
    index('follow_ups_diagnosis_idx').on(t.diagnosisId),
  ],
);

export const interviews = pgTable(
  'interviews',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    kind: varchar('kind', { length: 20 })
      .$type<InterviewKind>()
      .notNull()
      .default('INDIVIDUAL'),
    withParent: boolean('with_parent').notNull().default(false),
    studentId: integer('student_id').references(() => students.id, {
      onDelete: 'set null',
    }),
    groupId: integer('group_id').references((): AnyPgColumn => guidanceGroups.id, {
      onDelete: 'set null',
    }),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }),
    conductedAt: timestamp('conducted_at', { withTimezone: true }),
    status: varchar('status', { length: 20 })
      .$type<InterviewStatus>()
      .notNull()
      .default('SCHEDULED'),
    diagnosisSnapshot: jsonb('diagnosis_snapshot').$type<DiagnosisSnapshot>(),
    tickedSupportKeys: jsonb('ticked_support_keys')
      .$type<string[]>()
      .notNull()
      .default([]),
    selectedResourceIds: jsonb('selected_resource_ids')
      .$type<SelectedResourceIds>()
      .notNull()
      .default(EMPTY_SELECTED_RESOURCE_IDS),
    notes: text('notes'),
    confidentialNotes: text('confidential_notes'),
    outcome: varchar('outcome', { length: 20 }).$type<InterviewOutcome>(),
    nextStep: text('next_step'),
    durationSeconds: integer('duration_seconds').notNull().default(0),
    activityLogs: jsonb('activity_logs').$type<InterviewActivityLogItem[]>().default([]),
    followUpId: integer('follow_up_id').references((): AnyPgColumn => followUps.id, {
      onDelete: 'set null',
    }),
    parentId: integer('parent_id').references((): AnyPgColumn => interviews.id, {
      onDelete: 'set null',
    }),
    clientSubmissionId: uuid('client_submission_id'),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('interviews_adviser_year_number_idx').on(
      t.adviserId,
      t.schoolYearId,
      t.number,
    ),
    uniqueIndex('interviews_adviser_client_sub_idx').on(
      t.adviserId,
      t.clientSubmissionId,
    ),
    index('interviews_adviser_year_idx').on(t.adviserId, t.schoolYearId),
    index('interviews_student_idx').on(t.studentId),
    index('interviews_status_idx').on(t.status),
  ],
);

export const interviewAttendance = pgTable(
  'interview_attendance',
  {
    interviewId: integer('interview_id')
      .notNull()
      .references(() => interviews.id, { onDelete: 'cascade' }),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    present: boolean('present').notNull().default(true),
  },
  (t) => [
    primaryKey({
      columns: [t.interviewId, t.studentId],
      name: 'interview_attendance_pkey',
    }),
  ],
);

export const interviewsRelations = relations(interviews, ({ one, many }) => ({
  adviser: one(users, {
    fields: [interviews.adviserId],
    references: [users.id],
  }),
  schoolYear: one(schoolYears, {
    fields: [interviews.schoolYearId],
    references: [schoolYears.id],
  }),
  student: one(students, {
    fields: [interviews.studentId],
    references: [students.id],
  }),
  parent: one(interviews, {
    fields: [interviews.parentId],
    references: [interviews.id],
  }),
  attendance: many(interviewAttendance),
  selectSupports: many(interviewSelectSupports),
}));

export const interviewSelectSupports = pgTable(
  'interview_select_supports',
  {
    id: serial('id').primaryKey(),
    interviewId: integer('interview_id')
      .notNull()
      .references(() => interviews.id, { onDelete: 'cascade' }),
    diagnosisId: integer('diagnosis_id')
      .notNull()
      .references(() => diagnoses.id, { onDelete: 'cascade' }),
    supportStudentIds: jsonb('support_student_ids').$type<number[]>().notNull().default([]),
    supportCounselorIds: jsonb('support_counselor_ids').$type<number[]>().notNull().default([]),
    requiredProcedureIds: jsonb('required_procedure_ids').$type<number[]>().notNull().default([]),
    directionShedIds: jsonb('direction_shed_ids').$type<number[]>().notNull().default([]),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('interview_select_supports_unique').on(t.interviewId, t.diagnosisId),
    index('interview_select_supports_interview_idx').on(t.interviewId),
  ],
);

export const interviewSelectSupportsRelations = relations(
  interviewSelectSupports,
  ({ one }) => ({
    interview: one(interviews, {
      fields: [interviewSelectSupports.interviewId],
      references: [interviews.id],
    }),
    diagnosis: one(diagnoses, {
      fields: [interviewSelectSupports.diagnosisId],
      references: [diagnoses.id],
    }),
  }),
);

export const interviewAttendanceRelations = relations(
  interviewAttendance,
  ({ one }) => ({
    interview: one(interviews, {
      fields: [interviewAttendance.interviewId],
      references: [interviews.id],
    }),
    student: one(students, {
      fields: [interviewAttendance.studentId],
      references: [students.id],
    }),
  }),
);

