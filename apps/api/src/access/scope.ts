import { and, eq, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

/** The data an adviser's request may touch: their own rows, in one school year. */
export interface OwnerScope {
  adviserId: number;
  yearId: number;
  /** True when the requested year is not the current one (past years are read-only). */
  readOnly: boolean;
  /** True when the requested year is the immediately preceding school year. */
  isPreviousYear?: boolean;
}


/**
 * The one WHERE clause every owned query uses. Tables without a year column
 * (aliases, files) are limited by adviser only.
 */
export function ownedBy(
  table: { adviserId: AnyPgColumn; schoolYearId?: AnyPgColumn },
  scope: Pick<OwnerScope, 'adviserId' | 'yearId'>,
): SQL {
  const byAdviser = eq(table.adviserId, scope.adviserId);
  if (!table.schoolYearId) return byAdviser;
  return and(byAdviser, eq(table.schoolYearId, scope.yearId)) as SQL;
}
