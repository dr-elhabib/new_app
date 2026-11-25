import { sql } from 'drizzle-orm';
import { date, index, integer, pgTable, serial, text, uniqueIndex, varchar } from 'drizzle-orm/pg-core';
import type { JournalActivityType } from '@oriachad/shared';
import { timestamps } from './columns';
import { schoolYears, users } from './core';

/** The activity journal (2.18): manual entries plus entries derived from tasks and interviews. */
export const journalEntries = pgTable(
  'journal_entries',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    activityType: varchar('activity_type', { length: 24 }).$type<JournalActivityType>().notNull(),
    titleAr: varchar('title_ar', { length: 255 }).notNull(),
    audience: varchar('audience', { length: 60 }),
    beneficiaries: integer('beneficiaries').notNull().default(0),
    durationMinutes: integer('duration_minutes').notNull().default(0),
    notes: text('notes'),
    /** Set on derived entries; null for manual ones. */
    sourceKind: varchar('source_kind', { length: 12 }).$type<'TASK' | 'TASK_STEP' | 'INTERVIEW' | 'FOLLOW_UP'>(),
    sourceId: integer('source_id'),
    ...timestamps,
  },
  (t) => [
    index('journal_entries_adviser_year_date_idx').on(t.adviserId, t.schoolYearId, t.date),
    uniqueIndex('journal_entries_source_idx')
      .on(t.sourceKind, t.sourceId)
      .where(sql`${t.sourceId} is not null`),
  ],
);
