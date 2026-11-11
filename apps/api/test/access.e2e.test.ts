import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createUser, loginAgent, setStatus } from './support/users';

describe('access guards', () => {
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

  it('rejects a POST without the x-oriachad header (CSRF)', async () => {
    const res = await t.http().post('/api/test/public');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('accepts a POST with the header on a public route', async () => {
    expect((await t.http().post('/api/test/public').set('x-oriachad', '1')).status).toBe(201);
  });

  it('GET /auth/me without a cookie → 401', async () => {
    const res = await t.http().get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHENTICATED');
  });

  it('a PENDING adviser reaches /auth/me but not a scoped route', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db, { status: 'PENDING' });
    const agent = await loginAgent(t, user.email, password);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    const scoped = await agent.get('/api/test/scoped');
    expect(scoped.status).toBe(403);
    expect(scoped.body.code).toBe('ACCOUNT_NOT_ACTIVE');
  });

  it('an admin is refused on an adviser-scoped route', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db, { role: 'ADMIN', schoolType: null });
    const agent = await loginAgent(t, user.email, password);
    expect((await agent.get('/api/test/scoped')).status).toBe(403);
    expect((await agent.get('/api/test/admin')).status).toBe(200);
  });

  it('an adviser is refused on an admin route', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);
    const res = await agent.get('/api/test/admin');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('a user suspended after login is refused on the next request', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);
    expect((await agent.get('/api/test/scoped')).status).toBe(200);
    await setStatus(t.db, user.id, 'SUSPENDED');
    const res = await agent.get('/api/test/scoped');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_NOT_ACTIVE');
  });

  it('scoped routes answer NO_SCHOOL_YEAR when no year is published', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);
    const res = await agent.get('/api/test/scoped');
    expect(res.body.code).toBe('NO_SCHOOL_YEAR');
  });

  it('defaults to the current year, writable', async () => {
    const { currentId } = await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);
    const res = await agent.get('/api/test/scoped');
    expect(res.body).toEqual({ adviserId: user.id, yearId: currentId, readOnly: false });
  });

  it('a past year is readable but not writable', async () => {
    const { pastId } = await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);
    const read = await agent.get('/api/test/scoped').set('x-school-year', String(pastId));
    expect(read.status).toBe(200);
    expect(read.body.readOnly).toBe(true);
    const write = await agent.post('/api/test/scoped').set('x-school-year', String(pastId));
    expect(write.status).toBe(403);
    expect(write.body.code).toBe('YEAR_READ_ONLY');
  });

  it('an unknown year id → 404', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);
    expect((await agent.get('/api/test/scoped').set('x-school-year', '99999')).status).toBe(404);
  });

  it('/auth/me reports the current year', async () => {
    const { currentId } = await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);
    expect((await agent.get('/api/auth/me')).body.currentYearId).toBe(currentId);
  });
});
