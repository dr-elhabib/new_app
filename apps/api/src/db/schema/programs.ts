import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import type { StepCompletionMode, TaskStatus } from '@oriachad/shared';
import { technicalCards } from './cards';
import { timestamps } from './columns';
import { schoolYears, users } from './core';
import { files } from './files';
import { classes } from './students';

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

/** The card's steps as they were when the task started (2.16); later card edits never change them. */
export const taskStepSnapshots = pgTable(
  'task_step_snapshots',
  {
    id: serial('id').primaryKey(),
    programItemId: integer('program_item_id')
      .notNull()
      .references(() => programItems.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    kind: varchar('kind', { length: 30 }).notNull(),
    target: varchar('target', { length: 200 }),
    dependsOnPositions: jsonb('depends_on_positions').$type<number[]>().notNull().default([]),
    doneOn: date('done_on'),
    note: text('note'),
    attachmentFileId: integer('attachment_file_id').references(() => files.id, {
      onDelete: 'set null',
    }),
    completionMode: varchar('completion_mode', { length: 10 })
      .$type<StepCompletionMode>()
      .notNull()
      .default('MANUAL'),
    autoSourceRef: varchar('auto_source_ref', { length: 100 }),
    suggestedDone: boolean('suggested_done').notNull().default(false),
  },
  (t) => [uniqueIndex('task_step_snapshots_item_pos').on(t.programItemId, t.position)],
);

/** The week grid (2.17): one cell per (week, day, period). Layout, not history: cells may be deleted. */
export const weekSlots = pgTable(
  'week_slots',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    week: integer('week').notNull(),
    day: smallint('day').notNull(),
    period: smallint('period').notNull(),
    programItemId: integer('program_item_id').references(() => programItems.id, {
      onDelete: 'cascade',
    }),
    classId: integer('class_id').references(() => classes.id, { onDelete: 'set null' }),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    note: text('note'),
    isCustom: boolean('is_custom').notNull().default(false),
  },
  (t) => [
    uniqueIndex('week_slots_cell').on(t.adviserId, t.schoolYearId, t.week, t.day, t.period),
  ],
);
