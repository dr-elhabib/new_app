import { mkdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzleNodePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite, type PgliteDatabase } from 'drizzle-orm/pglite';
import { Pool } from 'pg';
import type { Env } from '../config/env';
import * as schema from './schema/index';

export type Database = NodePgDatabase<typeof schema> | PgliteDatabase<typeof schema>;

/** The transaction handle `db.transaction(async (tx) => …)` hands its callback. */
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * Anything a query can run on: the database itself, or an open transaction (the unit of work).
 * Repository-style helpers take an `Executor` first so a use case can run them inside one
 * transaction (clean-code-backend §7).
 */
export type Executor = Database | Transaction;

let pool: Pool | null = null;
let embedded: PGlite | null = null;

function createNodeDatabase(databaseUrl: string): NodePgDatabase<typeof schema> {
  pool = new Pool({ connectionString: databaseUrl, max: 10 });
  return drizzleNodePg(pool, { schema, casing: 'snake_case' });
}

function createEmbeddedDatabase(dataDir: string): PgliteDatabase<typeof schema> {
  // Ensure the storage directory exists before PGlite initializes files.
  mkdirSync(dataDir, { recursive: true });
  if (!embedded) {
    embedded = new PGlite(dataDir);
  }
  return drizzlePglite(embedded, { schema, casing: 'snake_case' });
}

/** Build a Drizzle client over a pg Pool. One pool per process. */
export function createDb(env: Env): { db: Database } {
  if (env.DATABASE_MODE === 'embedded') {
    return { db: createEmbeddedDatabase(env.EMBEDDED_PG_DATA_DIR) };
  }

  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required when DATABASE_MODE=postgres');
  }

  return { db: createNodeDatabase(env.DATABASE_URL) };
}

export async function closeDb(): Promise<void> {
  await pool?.end();
  try {
    await embedded?.close();
  } catch {
    // PGlite close quirk in Node.js
  }
  pool = null;
  embedded = null;
}

export { schema };
export { UnitOfWork } from './unit-of-work';
