import { testDatabaseUrl } from './test-db-url';

/**
 * Test-process environment. Runs before every test file, so `loadEnv()` sees
 * the test database and test-only secrets (never used outside tests).
 */
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testDatabaseUrl();
process.env.JWT_ACCESS_SECRET ??= 'test-access-secret-0123456789abcdef';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-0123456789abcdef';
process.env.MAIL_TRANSPORT = 'memory';
