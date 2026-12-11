import type {
  AvailabilitySlot,
  ReviewCardStatus,
  ReviewTaskType,
} from '@oriachad/shared';
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import { timestamps } from './columns';
import { schoolYears, users } from './core';
import { termEnum } from './enums';
import { students } from './students';
import { subjects } from './subjects';

export const reviewCardSettings = pgTable(
  'review_card_settings',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    primaryMinMinutes: integer('primary_min_minutes').notNull().default(90),
    secondary1MinMinutes: integer('secondary1_min_minutes').notNull().default(60),
    secondary2MinMinutes: integer('secondary2_min_minutes').notNull().default(45),
    primaryCoeffThreshold: integer('primary_coeff_threshold').notNull().default(5),
    secondary1CoeffThreshold: integer('secondary1_coeff_threshold').notNull().default(3),
    minDaysBeforeExam: integer('min_days_before_exam').notNull().default(15),
    excludedSubjectCodes: jsonb('excluded_subject_codes')
      .$type<string[]>()
      .notNull()
      .default(['SPORT', 'ART', 'TAM']),
    ...timestamps,
  },
  (t) => [uniqueIndex('review_card_settings_adviser_idx').on(t.adviserId)],
);

export const reviewAvailabilityPresets = pgTable(
  'review_availability_presets',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    nameAr: varchar('name_ar', { length: 120 }).notNull(),
    isDefault: boolean('is_default').notNull().default(false),
    slots: jsonb('slots').$type<AvailabilitySlot[]>().notNull().default([]),
    ...timestamps,
  },
  (t) => [index('review_availability_presets_adviser_idx').on(t.adviserId)],
);

export const reviewCardBatches = pgTable(
  'review_card_batches',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    sourceType: varchar('source_type', { length: 20 })
      .$type<'CLASS' | 'ANALYSIS' | 'CUSTOM'>()
      .notNull(),
    sourceRefId: integer('source_ref_id'),
    referenceTerm: termEnum('reference_term').notNull(),
    targetTerm: termEnum('target_term').notNull(),
    totalStudents: integer('total_students').notNull().default(0),
    ...timestamps,
  },
  (t) => [index('review_card_batches_adviser_year_idx').on(t.adviserId, t.schoolYearId)],
);

export const reviewCards = pgTable(
  'review_cards',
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
    batchId: integer('batch_id').references(() => reviewCardBatches.id, {
      onDelete: 'set null',
    }),
    referenceTerm: termEnum('reference_term').notNull(),
    targetTerm: termEnum('target_term').notNull(),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    effectiveStudyDays: integer('effective_study_days').notNull(),
    totalWeeklyMinutes: integer('total_weekly_minutes').notNull(),
    availabilitySlots: jsonb('availability_slots')
      .$type<AvailabilitySlot[]>()
      .notNull()
      .default([]),
    status: varchar('status', { length: 20 })
      .$type<ReviewCardStatus>()
      .notNull()
      .default('DRAFT'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('review_cards_adviser_year_student_term_idx').on(
      t.adviserId,
      t.schoolYearId,
      t.studentId,
      t.targetTerm,
    ),
    index('review_cards_adviser_year_idx').on(t.adviserId, t.schoolYearId),
    index('review_cards_batch_idx').on(t.batchId),
  ],
);

export const reviewCardSubjects = pgTable(
  'review_card_subjects',
  {
    id: serial('id').primaryKey(),
    reviewCardId: integer('review_card_id')
      .notNull()
      .references(() => reviewCards.id, { onDelete: 'cascade' }),
    subjectCode: varchar('subject_code', { length: 10 })
      .notNull()
      .references(() => subjects.code),
    coefficient: integer('coefficient').notNull(),
    referenceMark: numeric('reference_mark', { precision: 5, scale: 2 }),
    weaknessScore: numeric('weakness_score', { precision: 6, scale: 4 }).notNull(),
    weight: numeric('weight', { precision: 8, scale: 4 }).notNull(),
    percentage: numeric('percentage', { precision: 6, scale: 4 }).notNull(),
    allocatedMinutes: integer('allocated_minutes').notNull(),
    insufficientTime: boolean('insufficient_time').notNull().default(false),
  },
  (t) => [index('review_card_subjects_card_idx').on(t.reviewCardId)],
);

export const reviewCardSlots = pgTable(
  'review_card_slots',
  {
    id: serial('id').primaryKey(),
    reviewCardId: integer('review_card_id')
      .notNull()
      .references(() => reviewCards.id, { onDelete: 'cascade' }),
    dayOfWeek: integer('day_of_week').notNull(),
    startTime: varchar('start_time', { length: 5 }).notNull(),
    endTime: varchar('end_time', { length: 5 }).notNull(),
    subjectCode: varchar('subject_code', { length: 10 })
      .notNull()
      .references(() => subjects.code),
    durationMinutes: integer('duration_minutes').notNull(),
    taskType: varchar('task_type', { length: 20 })
      .$type<ReviewTaskType>()
      .notNull()
      .default('REVISION'),
  },
  (t) => [index('review_card_slots_card_idx').on(t.reviewCardId)],
);
