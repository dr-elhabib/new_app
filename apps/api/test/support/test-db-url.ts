/** The test database lives on the same server as DATABASE_URL, under its own name. */
export const TEST_DB_NAME = 'oriachad2_test';

export function testDatabaseUrl(base = process.env.DATABASE_URL): string {
  if (!base) throw new Error('DATABASE_URL must be set to run the API tests');
  const url = new URL(base);
  url.pathname = `/${TEST_DB_NAME}`;
  return url.toString();
}
