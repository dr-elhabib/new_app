import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MailService } from '../src/mail/mail.service';
import { createTestApp, type TestApp } from './support/app';
import { createUser, loginAgent } from './support/users';

describe('password reset', () => {
  let t: TestApp;
  let mail: MailService;
  beforeAll(async () => {
    t = await createTestApp();
    mail = t.app.get(MailService);
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    mail.outbox.length = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const request = (email: string) =>
    t.http().post('/api/auth/password-reset/request').set('x-oriachad', '1').send({ email });
  const confirm = (email: string, code: string, password: string) =>
    t
      .http()
      .post('/api/auth/password-reset/confirm')
      .set('x-oriachad', '1')
      .send({ email, code, password });
  const sentCode = (): string => {
    const match = /\b(\d{6})\b/.exec(mail.outbox.at(-1)?.text ?? '');
    if (!match?.[1]) throw new Error('no code in outbox');
    return match[1];
  };

  it('request for unknown email → 204 and outbox empty', async () => {
    expect((await request('nobody@test.local')).status).toBe(204);
    expect(mail.outbox).toHaveLength(0);
  });

  it('request → outbox has 1 mail containing a 6-digit code', async () => {
    const { user } = await createUser(t.db);
    expect((await request(user.email)).status).toBe(204);
    expect(mail.outbox).toHaveLength(1);
    expect(mail.outbox[0]?.subject).toBe('رمز إعادة تعيين كلمة السر');
    expect(sentCode()).toMatch(/^\d{6}$/);
  });

  it('second request within 60s → still 1 mail', async () => {
    const { user } = await createUser(t.db);
    await request(user.email);
    await request(user.email);
    expect(mail.outbox).toHaveLength(1);
  });

  it('confirm with right code → new password works, old fails, old refresh token is revoked', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);
    await request(user.email);
    expect((await confirm(user.email, sentCode(), 'NewPassw0rd')).status).toBe(204);

    const oldLogin = await t
      .http()
      .post('/api/auth/login')
      .set('x-oriachad', '1')
      .send({ email: user.email, password });
    expect(oldLogin.status).toBe(401);
    await loginAgent(t, user.email, 'NewPassw0rd');
    expect((await agent.post('/api/auth/refresh')).status).toBe(401);
  });

  it('a used code cannot be used again', async () => {
    const { user } = await createUser(t.db);
    await request(user.email);
    const code = sentCode();
    expect((await confirm(user.email, code, 'NewPassw0rd')).status).toBe(204);
    expect((await confirm(user.email, code, 'Other0pass')).body.code).toBe('CODE_INVALID');
  });

  it('wrong code 5 times → 6th (even correct) → CODE_TOO_MANY_ATTEMPTS', async () => {
    const { user } = await createUser(t.db);
    await request(user.email);
    const code = sentCode();
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i += 1) {
      expect((await confirm(user.email, wrong, 'NewPassw0rd')).body.code).toBe('CODE_INVALID');
    }
    expect((await confirm(user.email, code, 'NewPassw0rd')).body.code).toBe(
      'CODE_TOO_MANY_ATTEMPTS',
    );
  });

  it('code after 10 minutes → CODE_EXPIRED', async () => {
    const { user } = await createUser(t.db);
    await request(user.email);
    const code = sentCode();
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 10 * 60_000 + 1000 });
    expect((await confirm(user.email, code, 'NewPassw0rd')).body.code).toBe('CODE_EXPIRED');
  });

  it('11th login in a minute from the same client → 429 RATE_LIMITED', async () => {
    const agent = t.http().set('x-oriachad', '1');
    for (let i = 0; i < 10; i += 1) {
      const res = await agent
        .post('/api/auth/login')
        .send({ email: 'x@test.local', password: 'nope1234' });
      expect(res.status).toBe(401);
    }
    const blocked = await agent
      .post('/api/auth/login')
      .send({ email: 'x@test.local', password: 'nope1234' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('RATE_LIMITED');
  });
});
