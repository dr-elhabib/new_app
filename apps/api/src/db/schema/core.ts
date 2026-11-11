import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  varchar,
} from 'drizzle-orm/pg-core';
import { accountStatusEnum, schoolTypeEnum, termEnum, userRoleEnum } from './enums';

/** Common audit columns reused by every table. */
const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/**
 * Establishments are created/deleted by admins only (1.4). A school can host
 * several advisers, each working on their own data.
 */
export const establishments = pgTable(
  'establishments',
  {
    id: serial('id').primaryKey(),
    name: varchar('name', { length: 200 }).notNull(),
    schoolType: schoolTypeEnum('school_type').notNull(),
    wilaya: varchar('wilaya', { length: 100 }).notNull(),
    commune: varchar('commune', { length: 100 }).notNull(),
    ministryCode: varchar('ministry_code', { length: 50 }),
    ...timestamps,
  },
  (t) => [index('establishments_wilaya_idx').on(t.wilaya)],
);

/**
 * Users: advisers and admins. Password hash is never selected into a public DTO
 * (enforced in the repository layer). Phone/email are unique per adviser's own
 * data at the domain level; here email is globally unique for sign-in.
 */
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    fullName: varchar('full_name', { length: 120 }).notNull(),
    email: varchar('email', { length: 160 }).notNull(),
    phone: varchar('phone', { length: 20 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    role: userRoleEnum('role').notNull().default('ADVISER'),
    status: accountStatusEnum('status').notNull().default('PENDING'),
    schoolType: schoolTypeEnum('school_type'),
    establishmentId: integer('establishment_id').references(() => establishments.id),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    attestationPath: text('attestation_path'),
    rejectionReason: text('rejection_reason'),
    ...timestamps,
  },
  (t) => [
    unique('users_email_unique').on(t.email),
    index('users_establishment_idx').on(t.establishmentId),
  ],
);

/**
 * Rotated refresh tokens (1.6). We store only a hash of the token; rotation
 * revokes the old row and the whole chain is revoked at sign-out.
 */
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    familyId: varchar('family_id', { length: 64 }).notNull(),
    /** "Remember me": the refresh cookie outlives the browser session. */
    persistent: boolean('persistent').notNull().default(false),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    /** Set when the token was revoked by rotation (not by sign-out or theft). */
    replacedAt: timestamp('replaced_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('refresh_tokens_hash_unique').on(t.tokenHash),
    index('refresh_tokens_user_idx').on(t.userId),
    index('refresh_tokens_family_idx').on(t.familyId),
  ],
);

/**
 * School years are published by the admin. The current year switches itself on
 * the published start date (1.5); until then last year stays current.
 */
export const schoolYears = pgTable(
  'school_years',
  {
    id: serial('id').primaryKey(),
    label: varchar('label', { length: 20 }).notNull(), // e.g. "2026/2027"
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on').notNull(),
    published: boolean('published').notNull().default(false),
    ...timestamps,
  },
  (t) => [unique('school_years_label_unique').on(t.label)],
);

/** Trimesters with their exam dates, per school year. */
export const terms = pgTable(
  'terms',
  {
    id: serial('id').primaryKey(),
    schoolYearId: integer('school_year_id')
      .notNull()
      .references(() => schoolYears.id, { onDelete: 'cascade' }),
    term: termEnum('term').notNull(),
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on').notNull(),
    examStartsOn: date('exam_starts_on'),
    examEndsOn: date('exam_ends_on'),
  },
  (t) => [unique('terms_year_term_unique').on(t.schoolYearId, t.term)],
);

/** Official holidays, so plans and "this week" lists skip them (1.5, 3.3). */
export const holidays = pgTable('holidays', {
  id: serial('id').primaryKey(),
  schoolYearId: integer('school_year_id')
    .notNull()
    .references(() => schoolYears.id, { onDelete: 'cascade' }),
  label: varchar('label', { length: 120 }).notNull(),
  startsOn: date('starts_on').notNull(),
  endsOn: date('ends_on').notNull(),
});

/** Append-only audit log of admin and security-relevant actions (1.7). */
export const auditLog = pgTable(
  'audit_log',
  {
    id: serial('id').primaryKey(),
    actorUserId: integer('actor_user_id').references(() => users.id),
    action: varchar('action', { length: 80 }).notNull(),
    targetType: varchar('target_type', { length: 80 }),
    targetId: varchar('target_id', { length: 80 }),
    meta: text('meta'),
    at: timestamp('at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('audit_log_actor_idx').on(t.actorUserId)],
);

export const usersRelations = relations(users, ({ one }) => ({
  establishment: one(establishments, {
    fields: [users.establishmentId],
    references: [establishments.id],
  }),
}));

export const schoolYearsRelations = relations(schoolYears, ({ many }) => ({
  terms: many(terms),
  holidays: many(holidays),
}));
