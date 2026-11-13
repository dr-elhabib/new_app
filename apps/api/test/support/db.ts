import { sql } from 'drizzle-orm';
import type { Database } from '../../src/db/client';
import { DEFAULT_SUBJECTS, subjects } from '../../src/db/schema/index';

/** Empty every application table (ids restart at 1). Migrations bookkeeping is kept. */
export async function resetDb(db: Database): Promise<void> {
  const res = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public' and tablename not like '__drizzle%'`,
  );
  const tables = res.rows.map((r) => `"public"."${r.tablename}"`);
  if (tables.length === 0) return;
  await db.execute(sql.raw(`truncate ${tables.join(', ')} restart identity cascade`));
  await db.insert(subjects).values(DEFAULT_SUBJECTS).onConflictDoNothing();
}
