import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/db/schema/index.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://oriachad:oriachad_dev@localhost:5432/oriachad2',
  },
  casing: 'snake_case',
  verbose: true,
  strict: true,
});
