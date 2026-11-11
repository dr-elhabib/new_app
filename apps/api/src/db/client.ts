import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema/index';

export type Database = NodePgDatabase<typeof schema>;

let pool: Pool | null = null;

/** Build a Drizzle client over a pg Pool. One pool per process. */
export function createDb(databaseUrl: string): { db: Database; pool: Pool } {
  pool = new Pool({ connectionString: databaseUrl, max: 10 });
  const db = drizzle(pool, { schema, casing: 'snake_case' });
  return { db, pool };
}

export async function closeDb(): Promise<void> {
  await pool?.end();
  pool = null;
}

export { schema };
