import {
  integer,
  jsonb,
  pgTable,
  serial,
  timestamp,
  unique,
  varchar,
} from 'drizzle-orm/pg-core';
import { schoolYears, users } from './core';
import { files } from './files';

/**
 * Mapping of variations in school Excel column/value names to canonical system names.
 * An alias with adviserId = null is global; an adviser-specific alias overrides it.
 */
export const labelAliases = pgTable(
  'label_aliases',
  {
    id: serial('id').primaryKey(),
    kind: varchar('kind', { length: 40 }).notNull(),
    rawNormalized: varchar('raw_normalized', { length: 200 }).notNull(),
    canonical: varchar('canonical', { length: 200 }).notNull(),
    adviserId: integer('adviser_id').references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('label_aliases_unique')
      .on(t.kind, t.rawNormalized, t.adviserId)
      .nullsNotDistinct(),
  ],
);

/** Record of a committed spreadsheet import. */
export const importBatches = pgTable('import_batches', {
  id: serial('id').primaryKey(),
  adviserId: integer('adviser_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  schoolYearId: integer('school_year_id')
    .notNull()
    .references(() => schoolYears.id, { onDelete: 'cascade' }),
  kind: varchar('kind', { length: 40 }).notNull(),
  fileId: integer('file_id')
    .notNull()
    .references(() => files.id, { onDelete: 'cascade' }),
  committedRows: integer('committed_rows').notNull(),
  skippedRows: jsonb('skipped_rows').notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

