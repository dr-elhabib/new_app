import { relations } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  varchar,
} from 'drizzle-orm/pg-core';
import { timestamps } from './columns';
import { schoolYears, users } from './core';
import { levels, specialties, streams } from './curriculum';

export const studentSexEnum = pgEnum('student_sex', ['M', 'F']);
export const studentStatusEnum = pgEnum('student_status', [
  'ACTIVE',
  'TRANSFERRED',
  'REMOVED',
]);
export const schoolingSystemEnum = pgEnum('schooling_system', [
  'EXTERNAL',
  'HALF_BOARD',
  'BOARDING',
]);

export const classes = pgTable(
  'classes',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    code: varchar('code', { length: 20 }).notNull(),
    levelId: integer('level_id')
      .notNull()
      .references(() => levels.id),
    streamId: integer('stream_id').references(() => streams.id),
    specialtyId: integer('specialty_id').references(() => specialties.id),
    pendingSpecialtyId: integer('pending_specialty_id').references(() => specialties.id),
    headTeacherProfessorId: integer('head_teacher_professor_id'),
    presidentStudentId: integer('president_student_id'),
    breakSlots: jsonb('break_slots')
      .$type<Array<{ day: number; period: number }>>()
      .notNull()
      .default([]),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    unique('classes_adviser_year_code_idx').on(t.adviserId, t.schoolYearId, t.code),
    index('classes_year_idx').on(t.schoolYearId),
  ],
);

export const students = pgTable(
  'students',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    firstName: varchar('first_name', { length: 120 }),
    lastName: varchar('last_name', { length: 120 }),
    fullName: varchar('full_name', { length: 255 }).notNull(),
    normalizedName: varchar('normalized_name', { length: 255 }).notNull(),
    birthDate: date('birth_date', { mode: 'string' }).notNull(),
    sex: studentSexEnum('sex').notNull(),
    specialNeeds: text('special_needs'),
    healthNotes: text('health_notes'),
    isOrphan: boolean('is_orphan'),
    placeOfBirth: varchar('place_of_birth', { length: 255 }),
    isFatherOrphan: boolean('is_father_orphan').notNull().default(false),
    isMotherOrphan: boolean('is_mother_orphan').notNull().default(false),
    isNeedy: boolean('is_needy').notNull().default(false),
    fatherProfession: varchar('father_profession', { length: 255 }),
    motherProfession: varchar('mother_profession', { length: 255 }),
    tutorName: varchar('tutor_name', { length: 255 }),
    tutorPhone: varchar('tutor_phone', { length: 50 }),
    tutorEmail: varchar('tutor_email', { length: 255 }),
    hasChronicDisease: boolean('has_chronic_disease').notNull().default(false),
    status: studentStatusEnum('status').notNull().default('ACTIVE'),
    leftOn: date('left_on', { mode: 'string' }),
    sensitivePurgedAt: timestamp('sensitive_purged_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('students_adviser_norm_birth_idx').on(
      t.adviserId,
      t.normalizedName,
      t.birthDate,
    ),
  ],
);

export const enrollments = pgTable(
  'enrollments',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    classId: integer('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    repeating: boolean('repeating').notNull().default(false),
    schoolingSystem: schoolingSystemEnum('schooling_system').notNull().default('EXTERNAL'),
    isClassLeader: boolean('is_class_leader').notNull().default(false),
    enrolledOn: date('enrolled_on', { mode: 'string' }),
    repeatCount: integer('repeat_count').notNull().default(0),
    ...timestamps,
  },
  (t) => [
    unique('enrollments_student_year_idx').on(t.studentId, t.schoolYearId),
    index('enrollments_class_idx').on(t.classId),
    index('enrollments_year_idx').on(t.schoolYearId),
  ],
);

export const classesRelations = relations(classes, ({ one, many }) => ({
  adviser: one(users, {
    fields: [classes.adviserId],
    references: [users.id],
  }),
  schoolYear: one(schoolYears, {
    fields: [classes.schoolYearId],
    references: [schoolYears.id],
  }),
  enrollments: many(enrollments),
}));

export const studentsRelations = relations(students, ({ one, many }) => ({
  adviser: one(users, {
    fields: [students.adviserId],
    references: [users.id],
  }),
  enrollments: many(enrollments),
}));

export const enrollmentsRelations = relations(enrollments, ({ one }) => ({
  student: one(students, {
    fields: [enrollments.studentId],
    references: [students.id],
  }),
  schoolYear: one(schoolYears, {
    fields: [enrollments.schoolYearId],
    references: [schoolYears.id],
  }),
  class: one(classes, {
    fields: [enrollments.classId],
    references: [classes.id],
  }),
}));
