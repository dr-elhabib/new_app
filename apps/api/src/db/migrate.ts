import 'reflect-metadata';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { loadEnv } from '../config/env';
import { closeDb, createDb } from './client';

/** Apply all pending SQL migrations. Run in CI and on deploy before the app starts. */
async function main() {
  const env = loadEnv();
  const { db } = createDb(env.DATABASE_URL);
  console.log('Running migrations…');
  await migrate(db, { migrationsFolder: `${__dirname}/migrations` });
  console.log('Migrations complete.');
  await closeDb();
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
