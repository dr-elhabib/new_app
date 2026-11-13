import { boolean, index, integer, jsonb, pgTable, serial, unique, varchar } from 'drizzle-orm/pg-core';
import type { SchoolSlot } from '@oriachad/shared';
import { timestamps } from './columns';
import { schoolYears, users } from './core';
import { classes } from './students';
import { subjects } from './subjects';

export const professors = pgTable(
  'professors',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    fullName: varchar('full_name', { length: 255 }).notNull(),
    normalizedName: varchar('normalized_name', { length: 255 }).notNull(),
    subjectCode: varchar('subject_code', { length: 10 })
      .notNull()
      .references(() => subjects.code),
    phone: varchar('phone', { length: 30 }),
    email: varchar('email', { length: 255 }),
    ...timestamps,
  },
  (t) => [
    unique('professors_adviser_norm_subject_idx').on(t.adviserId, t.normalizedName, t.subjectCode),
    index('professors_adviser_idx').on(t.adviserId),
  ],
);

export const professorYears = pgTable(
  'professor_years',
  {
    id: serial('id').primaryKey(),
    professorId: integer('professor_id')
      .notNull()
      .references(() => professors.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    isActive: boolean('is_active').notNull().default(true),
    isCoordinator: boolean('is_coordinator').notNull().default(false),
    freeSlots: jsonb('free_slots').$type<SchoolSlot[]>().notNull().default([]),
    ...timestamps,
  },
  (t) => [
    unique('professor_years_prof_year_idx').on(t.professorId, t.schoolYearId),
    index('professor_years_year_idx').on(t.schoolYearId),
  ],
);

export const professorAssignments = pgTable(
  'professor_assignments',
  {
    id: serial('id').primaryKey(),
    professorId: integer('professor_id')
      .notNull()
      .references(() => professors.id, { onDelete: 'cascade' }),
    classId: integer('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    subjectCode: varchar('subject_code', { length: 10 })
      .notNull()
      .references(() => subjects.code),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (t) => [
    unique('professor_assignments_class_subject_year_idx').on(t.classId, t.subjectCode, t.schoolYearId),
    index('professor_assignments_prof_year_idx').on(t.professorId, t.schoolYearId),
    index('professor_assignments_year_idx').on(t.schoolYearId),
  ],
);
