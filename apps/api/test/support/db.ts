import { sql } from 'drizzle-orm';
import type { Database } from '../../src/db/client';
import { DEFAULT_SUBJECTS, levels, specialties, streams, subjects } from '../../src/db/schema/index';
import { LEVELS_SEED, SPECIALTIES_SEED, STREAMS_SEED } from '../../src/db/seeds/curriculum';

/** Empty every application table (ids restart at 1). Migrations bookkeeping is kept. */
export async function resetDb(db: Database): Promise<void> {
  const res = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public' and tablename not like '__drizzle%'`,
  );
  const tables = res.rows.map((r) => `"public"."${r.tablename}"`);
  if (tables.length === 0) return;
  await db.execute(sql.raw(`truncate ${tables.join(', ')} restart identity cascade`));
  await db.insert(subjects).values(DEFAULT_SUBJECTS).onConflictDoNothing();
  // Lookup tables only (cheap); tests needing curriculum rows seed them themselves.
  await db.insert(levels).values(LEVELS_SEED);
  await db.insert(streams).values(STREAMS_SEED);
  await db.insert(specialties).values(
    SPECIALTIES_SEED.map((s) => ({
      code: s.code,
      streamId: STREAM_ID[s.streamCode]!,
      nameAr: s.nameAr,
      nameVariants: s.nameVariants,
      orderIndex: s.orderIndex,
    })),
  );
}

/** Level/stream/specialty ids by code: deterministic because resetDb restarts identities and seeds in seed-array order. */
export const LEVEL_ID: Record<string, number> = Object.fromEntries(LEVELS_SEED.map((l, i) => [l.code, i + 1]));
export const STREAM_ID: Record<string, number> = Object.fromEntries(STREAMS_SEED.map((s, i) => [s.code, i + 1]));
export const SPECIALTY_ID: Record<string, number> = Object.fromEntries(
  SPECIALTIES_SEED.map((s, i) => [s.code, i + 1]),
);
