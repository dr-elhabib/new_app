import { sql } from 'drizzle-orm';
import {
  date,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import type { TaskStatus } from '@oriachad/shared';
import { technicalCards } from './cards';
import { timestamps } from './columns';
import { schoolYears, users } from './core';

/** One planned activity of an adviser's year program (2.15); a task once started (2.16). */
export const programItems = pgTable(
  'program_items',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    /** null = custom item added by the adviser. */
    technicalCardId: integer('technical_card_id').references(() => technicalCards.id, {
      onDelete: 'set null',
    }),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    /** Classes the activity targets (used by the week program and journal). */
    classIds: jsonb('class_ids').$type<number[]>().notNull().default([]),
    plannedStart: date('planned_start').notNull(),
    plannedEnd: date('planned_end').notNull(),
    status: varchar('status', { length: 20 }).$type<TaskStatus>().notNull().default('PLANNED'),
    statusReason: text('status_reason'),
    startedAt: timestamp('started_at', { withTimezone: true }),
    doneAt: timestamp('done_at', { withTimezone: true }),
    feedback: text('feedback'),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('program_items_one_per_card')
      .on(t.adviserId, t.schoolYearId, t.technicalCardId)
      .where(sql`${t.technicalCardId} is not null`),
    index('program_items_adviser_year_idx').on(t.adviserId, t.schoolYearId),
  ],
);
