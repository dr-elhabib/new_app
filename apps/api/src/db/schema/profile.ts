import { relations } from 'drizzle-orm';
import {
  integer,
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
import { files } from './files';

export const schoolRegimeEnum = pgEnum('school_regime', [
  'EXTERNAT',
  'DEMI_PENSION',
  'INTERNAT',
]);

export const staffRoleEnum = pgEnum('staff_role', [
  'DIRECTOR',
  'DEPUTY_DIRECTOR',
  'SUPERVISOR_GENERAL',
  'SUPERVISOR',
  'OTHER',
]);

export const schoolProfiles = pgTable(
  'school_profiles',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    regime: schoolRegimeEnum('regime').notNull().default('EXTERNAT'),
    phone: varchar('phone', { length: 30 }),
    email: varchar('email', { length: 255 }),
    address: text('address'),
    logoFileId: integer('logo_file_id').references(() => files.id, { onDelete: 'set null' }),
    stampFileId: integer('stamp_file_id').references(() => files.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [unique('school_profiles_adviser_unique').on(t.adviserId)],
);

export const staffMembers = pgTable(
  'staff_members',
  {
    id: serial('id').primaryKey(),
    adviserId: integer('adviser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    role: staffRoleEnum('role').notNull(),
    fullName: varchar('full_name', { length: 255 }).notNull(),
    phone: varchar('phone', { length: 30 }),
    email: varchar('email', { length: 255 }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...timestamps,
  },
);

export const schoolProfilesRelations = relations(schoolProfiles, ({ one }) => ({
  adviser: one(users, {
    fields: [schoolProfiles.adviserId],
    references: [users.id],
  }),
  logoFile: one(files, {
    fields: [schoolProfiles.logoFileId],
    references: [files.id],
  }),
  stampFile: one(files, {
    fields: [schoolProfiles.stampFileId],
    references: [files.id],
  }),
}));

export const staffMembersRelations = relations(staffMembers, ({ one }) => ({
  adviser: one(users, {
    fields: [staffMembers.adviserId],
    references: [users.id],
  }),
  schoolYear: one(schoolYears, {
    fields: [staffMembers.schoolYearId],
    references: [schoolYears.id],
  }),
}));
