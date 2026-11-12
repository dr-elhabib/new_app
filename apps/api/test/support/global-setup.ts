import { rmSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';
import { TEST_DB_NAME, testDatabaseUrl } from './test-db-url';

/** Create the test database if it is missing, then apply every migration once. */
export default async function setup(): Promise<void> {
  const isEmbedded = process.env.DATABASE_MODE === 'embedded' || !process.env.DATABASE_URL;
  if (isEmbedded) {
    process.env.DATABASE_MODE = 'embedded';
    const dataDir = process.env.EMBEDDED_PG_DATA_DIR || path.resolve(__dirname, '../../.pglite-test');
    process.env.EMBEDDED_PG_DATA_DIR = dataDir;
    try {
      rmSync(dataDir, { recursive: true, force: true });
    } catch {}
    mkdirSync(dataDir, { recursive: true });
    const pglite = new PGlite(dataDir);
    await migratePglite(drizzlePglite(pglite), {
      migrationsFolder: path.resolve(__dirname, '../../src/db/migrations'),
    });
    await pglite.close();
    return;
  }

  process.env.DATABASE_URL ??= 'postgres://oriachad:oriachad_dev@localhost:5432/oriachad2';
  const adminUrl = new URL(process.env.DATABASE_URL);
  adminUrl.pathname = '/postgres';
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  const found = await admin.query('select 1 from pg_database where datname = $1', [TEST_DB_NAME]);
  if (found.rowCount === 0) await admin.query(`create database ${TEST_DB_NAME}`);
  await admin.end();

  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  await migrate(drizzle(client), {
    migrationsFolder: path.resolve(__dirname, '../../src/db/migrations'),
  });
  await client.end();
}
