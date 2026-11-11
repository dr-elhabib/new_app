import 'reflect-metadata';
import { migrate as migrateNodePg } from 'drizzle-orm/node-postgres/migrator';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import type { PgliteDatabase } from 'drizzle-orm/pglite';
import { loadEnv } from '../config/env';
import { closeDb, createDb } from './client';
import type * as schema from './schema/index';

/** Apply all pending SQL migrations. Run in CI and on deploy before the app starts. */
async function main() {
  const env = loadEnv();
  const { db } = createDb(env);
  console.log('Running migrations…');
  if (env.DATABASE_MODE === 'embedded') {
    await migratePglite(db as PgliteDatabase<typeof schema>, {
      migrationsFolder: `${__dirname}/migrations`,
    });
  } else {
    await migrateNodePg(db as NodePgDatabase<typeof schema>, {
      migrationsFolder: `${__dirname}/migrations`,
    });
  }
  console.log('Migrations complete.');
  await closeDb();
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
