import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { refreshTokens } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createUser, loginAgent, setStatus } from './support/users';

function cookieHeader(res: { headers: Record<string, unknown> }): string[] {
  const raw = res.headers['set-cookie'];
  return Array.isArray(raw) ? (raw as string[]) : [];
}
function cookieValue(cookies: string[], name: string): string | undefined {
  const c = cookies.find((x) => x.startsWith(`${name}=`));
  return c?.split(';')[0]?.slice(name.length + 1);
}

describe('auth', () => {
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

  it('login sets oa_at, oa_rt, oa_s and returns user without passwordHash', async () => {
    const { user, password } = await createUser(t.db);
    const res = await t
      .http()
      .post('/api/auth/login')
      .set('x-oriachad', '1')
      .send({ email: user.email, password });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(user.email);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    const cookies = cookieHeader(res);
    for (const name of ['oa_at', 'oa_rt', 'oa_s']) expect(cookieValue(cookies, name)).toBeTruthy();
    expect(cookies.find((c) => c.startsWith('oa_rt='))).toContain('Path=/api/auth');
    expect(cookies.find((c) => c.startsWith('oa_at='))).toContain('HttpOnly');
  });

  it('login with wrong password → 401 INVALID_CREDENTIALS', async () => {
    const { user } = await createUser(t.db);
    const res = await t
      .http()
      .post('/api/auth/login')
      .set('x-oriachad', '1')
      .send({ email: user.email, password: 'wrong-pass1' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('login with unknown email → 401 INVALID_CREDENTIALS', async () => {
    const res = await t
      .http()
      .post('/api/auth/login')
      .set('x-oriachad', '1')
      .send({ email: 'nobody@test.local', password: 'whatever1' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('suspended user → 403 ACCOUNT_NOT_ACTIVE', async () => {
    const { user, password } = await createUser(t.db, { status: 'SUSPENDED' });
    const res = await t
      .http()
      .post('/api/auth/login')
      .set('x-oriachad', '1')
      .send({ email: user.email, password });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_NOT_ACTIVE');
  });

  it('refresh rotates: old token row revoked, new row same familyId', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);
    const res = await agent.post('/api/auth/refresh');
    expect(res.status).toBe(204);
    const rows = await t.db.select().from(refreshTokens).where(eq(refreshTokens.userId, user.id));
    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((r) => r.familyId)).size).toBe(1);
    expect(rows.filter((r) => r.revokedAt !== null)).toHaveLength(1);
    expect(rows.find((r) => r.revokedAt !== null)?.replacedAt).not.toBeNull();
  });

  it('second refresh with the same old token within 30s → 204, family still valid', async () => {
    const { user, password } = await createUser(t.db);
    const login = await t
      .http()
      .post('/api/auth/login')
      .set('x-oriachad', '1')
      .send({ email: user.email, password });
    const oldRt = cookieValue(cookieHeader(login), 'oa_rt');
    const send = () =>
      t.http().post('/api/auth/refresh').set('x-oriachad', '1').set('Cookie', `oa_rt=${oldRt}`);
    expect((await send()).status).toBe(204);
    const second = await send();
    expect(second.status).toBe(204);
    expect(cookieValue(cookieHeader(second), 'oa_rt')).toBeUndefined();
    const live = (await t.db.select().from(refreshTokens)).filter((r) => r.revokedAt === null);
    expect(live).toHaveLength(1);
  });

  it('refresh with a token rotated 31s ago → 401 SESSION_EXPIRED and every family row revoked', async () => {
    const { user, password } = await createUser(t.db);
    const login = await t
      .http()
      .post('/api/auth/login')
      .set('x-oriachad', '1')
      .send({ email: user.email, password });
    const oldRt = cookieValue(cookieHeader(login), 'oa_rt');
    const send = () =>
      t.http().post('/api/auth/refresh').set('x-oriachad', '1').set('Cookie', `oa_rt=${oldRt}`);
    expect((await send()).status).toBe(204);
    await t.db.update(refreshTokens).set({ replacedAt: new Date(Date.now() - 31_000) });
    const reuse = await send();
    expect(reuse.status).toBe(401);
    expect(reuse.body.code).toBe('SESSION_EXPIRED');
    const live = (await t.db.select().from(refreshTokens)).filter((r) => r.revokedAt === null);
    expect(live).toHaveLength(0);
  });

  it('logout revokes family and clears cookies; refresh afterwards → 401', async () => {
    const { user, password } = await createUser(t.db);
    const login = await t
      .http()
      .post('/api/auth/login')
      .set('x-oriachad', '1')
      .send({ email: user.email, password });
    const rt = cookieValue(cookieHeader(login), 'oa_rt');
    const out = await t
      .http()
      .post('/api/auth/logout')
      .set('x-oriachad', '1')
      .set('Cookie', `oa_rt=${rt}`);
    expect(out.status).toBe(204);
    expect(cookieHeader(out).some((c) => c.startsWith('oa_at=;'))).toBe(true);
    const again = await t
      .http()
      .post('/api/auth/refresh')
      .set('x-oriachad', '1')
      .set('Cookie', `oa_rt=${rt}`);
    expect(again.status).toBe(401);
  });

  it('rememberMe=false → oa_rt has no Max-Age; rememberMe=true → it has one', async () => {
    const { user, password } = await createUser(t.db);
    const short = await t
      .http()
      .post('/api/auth/login')
      .set('x-oriachad', '1')
      .send({ email: user.email, password });
    expect(cookieHeader(short).find((c) => c.startsWith('oa_rt='))).not.toMatch(/Max-Age/i);
    const long = await t
      .http()
      .post('/api/auth/login')
      .set('x-oriachad', '1')
      .send({ email: user.email, password, rememberMe: true });
    expect(cookieHeader(long).find((c) => c.startsWith('oa_rt='))).toMatch(/Max-Age/i);
  });

  it('a suspended user can no longer refresh', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);
    await setStatus(t.db, user.id, 'SUSPENDED');
    expect((await agent.post('/api/auth/refresh')).status).toBe(401);
  });
});
