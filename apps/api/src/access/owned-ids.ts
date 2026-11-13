import { AppError, ErrorCode } from '@oriachad/shared';
import { and, eq, inArray } from 'drizzle-orm';
import type { Database } from '../db/client';
import { classes, guidanceGroups, students } from '../db/schema/index';

/**
 * `ownedBy` guards the row a URL addresses; these guard ids that arrive in a
 * request body or query. An id that is not the adviser's answers 404 (never 403),
 * exactly like an id that does not exist, so nothing leaks.
 */

export async function assertStudentsOwned(
  db: Database,
  adviserId: number,
  ids: ReadonlyArray<number | null | undefined>,
): Promise<void> {
  const wanted = [...new Set(ids.filter((x): x is number => typeof x === 'number'))];
  if (wanted.length === 0) return;
  const rows = await db
    .select({ id: students.id })
    .from(students)
    .where(and(eq(students.adviserId, adviserId), inArray(students.id, wanted)));
  if (rows.length !== wanted.length) throw new AppError(ErrorCode.NOT_FOUND);
}

export async function assertClassesOwned(
  db: Database,
  adviserId: number,
  ids: ReadonlyArray<number | null | undefined>,
): Promise<void> {
  const wanted = [...new Set(ids.filter((x): x is number => typeof x === 'number'))];
  if (wanted.length === 0) return;
  const rows = await db
    .select({ id: classes.id })
    .from(classes)
    .where(and(eq(classes.adviserId, adviserId), inArray(classes.id, wanted)));
  if (rows.length !== wanted.length) throw new AppError(ErrorCode.NOT_FOUND);
}

export async function assertGroupOwned(
  db: Database,
  adviserId: number,
  id: number | null | undefined,
): Promise<void> {
  if (typeof id !== 'number') return;
  const [row] = await db
    .select({ id: guidanceGroups.id })
    .from(guidanceGroups)
    .where(and(eq(guidanceGroups.id, id), eq(guidanceGroups.adviserId, adviserId)));
  if (!row) throw new AppError(ErrorCode.NOT_FOUND);
}
