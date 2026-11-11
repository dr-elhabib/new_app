import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import path from 'node:path';
import { Client } from 'pg';
import { TEST_DB_NAME, testDatabaseUrl } from './test-db-url';

/** Create the test database if it is missing, then apply every migration once. */
export default async function setup(): Promise<void> {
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
