import { pgEnum } from 'drizzle-orm/pg-core';

/** Postgres enums mirror the stable domain enums in @oriachad/shared. */
export const schoolTypeEnum = pgEnum('school_type', ['PRIMARY', 'MIDDLE', 'SECONDARY']);
export const userRoleEnum = pgEnum('user_role', ['ADVISER', 'ADMIN']);
export const accountStatusEnum = pgEnum('account_status', [
  'PENDING',
  'ACTIVE',
  'REJECTED',
  'SUSPENDED',
]);
export const termEnum = pgEnum('term', ['T1', 'T2', 'T3', 'ANNUAL']);
