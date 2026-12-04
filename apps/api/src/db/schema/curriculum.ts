import { sql } from 'drizzle-orm';
import {
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import { users } from './core';
import { schoolTypeEnum } from './enums';
import { subjects } from './subjects';

export const levels = pgTable(
  'levels',
  {
    id: serial('id').primaryKey(),
    code: varchar('code', { length: 10 }).notNull().unique(),
    nameAr: varchar('name_ar', { length: 100 }).notNull(),
    schoolType: schoolTypeEnum('school_type').notNull(),
    orderIndex: integer('order_index').notNull(),
  },
);

export const streams = pgTable(
  'streams',
  {
    id: serial('id').primaryKey(),
    code: varchar('code', { length: 10 }).notNull().unique(),
    nameAr: varchar('name_ar', { length: 100 }).notNull(),
  },
);

export const curriculum = pgTable(
  'curriculum',
  {
    id: serial('id').primaryKey(),
    subjectCode: varchar('subject_code', { length: 10 })
      .notNull()
      .references(() => subjects.code),
    levelId: integer('level_id')
      .notNull()
      .references(() => levels.id),
    streamId: integer('stream_id').references(() => streams.id),
    coefficient: integer('coefficient').notNull(),
  },
  (t) => [
    uniqueIndex('curriculum_no_stream_idx')
      .on(t.subjectCode, t.levelId)
      .where(sql`${t.streamId} is null`),
    uniqueIndex('curriculum_with_stream_idx')
      .on(t.subjectCode, t.levelId, t.streamId)
      .where(sql`${t.streamId} is not null`),
  ],
);

export const specialties = pgTable('specialties', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 20 }).notNull().unique(),
  streamId: integer('stream_id')
    .notNull()
    .references(() => streams.id),
  nameAr: varchar('name_ar', { length: 100 }).notNull(),
  nameVariants: text('name_variants').array().notNull(),
  orderIndex: integer('order_index').notNull(),
  retiredAt: timestamp('retired_at', { withTimezone: true }),
});

export const adviserSpecialties = pgTable(
  'adviser_specialties',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    specialtyId: integer('specialty_id')
      .notNull()
      .references(() => specialties.id),
  },
  (t) => [uniqueIndex('adviser_specialties_unique_idx').on(t.adviserId, t.specialtyId)],
);
