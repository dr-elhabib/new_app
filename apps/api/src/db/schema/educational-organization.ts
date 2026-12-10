import {
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import type {
  OrganizationResult,
  OrganizationSettingsBody,
  OrganizationStation,
  ResolvedRule,
} from '@oriachad/shared';
import { schoolYears, users } from './core';
import { students } from './students';

export interface OrganizationSnapshotPayload {
  result: OrganizationResult;
  resolved: ResolvedRule[];
  settings: OrganizationSettingsBody;
}

export const organizationSettings = pgTable(
  'organization_settings',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    body: jsonb('body').$type<OrganizationSettingsBody>().notNull(),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('organization_settings_adviser_year_uq').on(t.adviserId, t.schoolYearId)],
);

export const organizationSnapshots = pgTable(
  'organization_snapshots',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    station: varchar('station', { length: 10 }).$type<OrganizationStation>().notNull(),
    savedAt: timestamp('saved_at', { withTimezone: true }).notNull(),
    inputsVersion: timestamp('inputs_version', { withTimezone: true }),
    payload: jsonb('payload').$type<OrganizationSnapshotPayload>().notNull(),
  },
  (t) => [
    uniqueIndex('organization_snapshots_adviser_year_station_uq').on(
      t.adviserId,
      t.schoolYearId,
      t.station,
    ),
  ],
);

export const organizationSnapshotHistory = pgTable(
  'organization_snapshot_history',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    station: varchar('station', { length: 10 }).$type<OrganizationStation>().notNull(),
    savedAt: timestamp('saved_at', { withTimezone: true }).notNull(),
    inputsVersion: timestamp('inputs_version', { withTimezone: true }),
    payload: jsonb('payload').$type<OrganizationSnapshotPayload>().notNull(),
  },
  (t) => [
    index('organization_snapshot_history_adviser_year_station_saved_idx').on(
      t.adviserId,
      t.schoolYearId,
      t.station,
      t.savedAt,
    ),
  ],
);

export const organizationOverrides = pgTable(
  'organization_overrides',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    station: varchar('station', { length: 10 }).$type<OrganizationStation>().notNull(),
    kind: varchar('kind', { length: 15 }).notNull(),
    studentId: integer('student_id').references(() => students.id, { onDelete: 'cascade' }),
    rowKey: varchar('row_key', { length: 40 }),
    field: varchar('field', { length: 20 }),
    value: integer('value'),
    decision: varchar('decision', { length: 10 }),
    reasonAr: text('reason_ar').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('organization_overrides_adviser_year_station_kind_target_uq')
      .on(t.adviserId, t.schoolYearId, t.station, t.kind, t.studentId, t.rowKey)
      .nullsNotDistinct(),
  ],
);
