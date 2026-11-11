import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { errorEvents } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createUser, loginAgent } from './support/users';

describe('telemetry (usage counters and error tracking)', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
  });

  it('login records SIGN_IN; admin usage endpoint returns count 1 for today', async () => {
    const admin = await createUser(t.db, { role: 'ADMIN', schoolType: null });
    const user = await createUser(t.db);

    const adminAgent = await loginAgent(t, admin.user.email, admin.password);

    // Login as normal user
    await loginAgent(t, user.user.email, user.password);

    // Query usage as admin
    const today = new Date().toISOString().slice(0, 10);
    const usageRes = await adminAgent.get(`/api/admin/usage?from=${today}&to=${today}`);

    expect(usageRes.status).toBe(200);
    const signInEvents = usageRes.body.find((e: any) => e.event === 'SIGN_IN');
    expect(signInEvents).toBeDefined();
    // Admin login + user login both record SIGN_IN
    expect(signInEvents.count).toBeGreaterThanOrEqual(2);
  });

  it('a route that throws a plain Error → 500 {code:"UNKNOWN"} and one error_events row with no request body', async () => {
    const sensitivePassword = 'SUPER_SECRET_UNLEAKABLE_PASSWORD_123!';
    const res = await t
      .http()
      .post('/api/test/boom')
      .set('x-oriachad', '1')
      .send({ password: sensitivePassword, foo: 'bar' });

    expect(res.status).toBe(500);
    expect(res.body.code).toBe('UNKNOWN');
    expect(res.headers['x-request-id']).toBeDefined();

    // Check error_events in DB
    const rows = await t.db.select().from(errorEvents);
    expect(rows).toHaveLength(1);
    const err = rows[0]!;
    expect(err.source).toBe('api');
    expect(err.status).toBe(500);
    expect(err.code).toBe('UNKNOWN');
    expect(err.message).toContain('test explosion');
    expect(err.requestId).toBe(res.headers['x-request-id']);

    // Crucial security guarantee: no column contains the request body or password
    const stringified = JSON.stringify(err);
    expect(stringified).not.toContain(sensitivePassword);
  });

  it('client error is stored with source "web"', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const res = await agent
      .post('/api/client-errors')
      .set('x-oriachad', '1')
      .send({
        message: 'Uncaught TypeError: Cannot read properties of undefined',
        stack: 'TypeError at Component (bundle.js:123)',
        route: '/casework/students',
      });

    expect(res.status).toBe(204);

    const rows = await t.db
      .select()
      .from(errorEvents)
      .where(eq(errorEvents.source, 'web'));

    expect(rows).toHaveLength(1);
    const webErr = rows[0]!;
    expect(webErr.source).toBe('web');
    expect(webErr.route).toBe('/casework/students');
    expect(webErr.message).toContain('Cannot read properties of undefined');
    expect(webErr.userId).toBe(user.id);
  });

  it('adviser → /admin/usage 403', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const res = await agent.get('/api/admin/usage');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });
});
