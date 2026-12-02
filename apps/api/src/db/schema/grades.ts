import type { StoredTermAverageSource } from '@oriachad/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  timestamp,
  unique,
  varchar,
} from 'drizzle-orm/pg-core';
import { timestamps } from './columns';
import { schoolYears, users } from './core';
import { importBatches } from './imports';
import { classes, students } from './students';
import { subjects } from './subjects';

export const grades = pgTable(
  'grades',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    term: varchar('term', { length: 10 }).notNull(),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    classId: integer('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    subjectCode: varchar('subject_code', { length: 10 })
      .notNull()
      .references(() => subjects.code),
    mark: numeric('mark', { precision: 5, scale: 2 }),
    isAbsent: boolean('is_absent').notNull().default(false),
    importBatchId: integer('import_batch_id').references(() => importBatches.id, {
      onDelete: 'set null',
    }),
    updatedByUserId: integer('updated_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [
    unique('grades_student_year_term_subject_idx').on(
      t.studentId,
      t.schoolYearId,
      t.term,
      t.subjectCode,
    ),
    index('grades_adviser_year_idx').on(t.adviserId, t.schoolYearId),
    index('grades_class_term_idx').on(t.classId, t.term),
  ],
);

export const gradeMatches = pgTable(
  'grade_matches',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    rawNormalizedName: varchar('raw_normalized_name', { length: 255 }).notNull(),
    birthDate: varchar('birth_date', { length: 10 }).notNull(),
    studentId: integer('student_id').references(() => students.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (t) => [
    unique('grade_matches_unique_idx').on(
      t.adviserId,
      t.schoolYearId,
      t.rawNormalizedName,
      t.birthDate,
    ),
    index('grade_matches_adviser_year_idx').on(t.adviserId, t.schoolYearId),
  ],
);

export const termLocks = pgTable(
  'term_locks',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    term: varchar('term', { length: 10 }).notNull(),
    lockedAt: timestamp('locked_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    lockedByUserId: integer('locked_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
  },
  (t) => [
    unique('term_locks_adviser_year_term_idx').on(t.adviserId, t.schoolYearId, t.term),
    index('term_locks_adviser_year_idx').on(t.adviserId, t.schoolYearId),
  ],
);

/**
 * The official term general average (المعدل الفصلي, decision D1): imported from the
 * Ministry sheet or typed in the grade grid. No row means "use the computed average".
 */
export const termAverages = pgTable(
  'term_averages',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    term: varchar('term', { length: 10 }).notNull(),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    classId: integer('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    value: numeric('value', { precision: 5, scale: 2 }).notNull(),
    source: varchar('source', { length: 10 }).$type<StoredTermAverageSource>().notNull(),
    updatedByUserId: integer('updated_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [
    unique('term_averages_student_year_term_idx').on(t.studentId, t.schoolYearId, t.term),
    index('term_averages_adviser_year_idx').on(t.adviserId, t.schoolYearId),
  ],
);
