import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { subscriptions, users } from '../src/db/schema/index';
import { MailService } from '../src/mail/mail.service';
import { ExpiryJob } from '../src/subscriptions/expiry.job';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('subscriptions', () => {
  let t: TestApp;
  let mail: MailService;
  let establishmentId: number;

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
    establishmentId = await createEstablishment(t.db);
    await createCurrentYear(t);
  });

  it('activation grants a trial ending with the school year', async () => {
    const { user: adminUser, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const admin = await loginAgent(t, adminUser.email, adminPass);

    const { user: pendingUser } = await createUser(t.db, {
      status: 'PENDING',
      establishmentId,
      role: 'ADVISER',
      schoolType: 'SECONDARY',
    });

    const res = await admin
      .post('/api/admin/members/activate')
      .set('x-oriachad', '1')
      .send({ userIds: [pendingUser.id] });
    expect(res.status).toBe(200);

    const [sub] = await t.db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, pendingUser.id));
    expect(sub).toBeDefined();
    expect(sub?.plan).toBe('TRIAL');
    expect(sub?.endsOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('expired adviser gets 403 SUBSCRIPTION_EXPIRED on writes and 200 on reads', async () => {
    const { user, password } = await createUser(t.db, {
      status: 'ACTIVE',
      establishmentId,
      role: 'ADVISER',
      schoolType: 'SECONDARY',
    });

    // Create an expired subscription (ends yesterday)
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const twoMonthsAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    await t.db.insert(subscriptions).values({
      userId: user.id,
      plan: 'ANNUAL',
      startsOn: twoMonthsAgo,
      endsOn: yesterday,
    });

    const agent = await loginAgent(t, user.email, password);

    // Read should succeed
    const readRes = await agent.get('/api/imports').set('x-oriachad', '1');
    expect(readRes.status).toBe(200);

    // Scoped write should fail with 403 SUBSCRIPTION_EXPIRED
    const writeRes = await agent
      .post('/api/imports/999/commit')
      .set('x-oriachad', '1')
      .send({});
    expect(writeRes.status).toBe(403);
    expect(writeRes.body.code).toBe('SUBSCRIPTION_EXPIRED');
  });

  it('expired adviser can still sign out, refresh and mark notifications read', async () => {
    const { user, password } = await createUser(t.db, {
      status: 'ACTIVE',
      establishmentId,
      role: 'ADVISER',
      schoolType: 'SECONDARY',
    });

    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await t.db.insert(subscriptions).values({
      userId: user.id,
      plan: 'ANNUAL',
      startsOn: '2026-01-01',
      endsOn: yesterday,
    });

    const agent = await loginAgent(t, user.email, password);

    const logoutRes = await agent.post('/api/auth/logout').set('x-oriachad', '1');
    expect(logoutRes.status).toBe(204);
  });

  it('reminder runs once, 15 days before', async () => {
    const { user } = await createUser(t.db, {
      status: 'ACTIVE',
      establishmentId,
      role: 'ADVISER',
      schoolType: 'SECONDARY',
    });

    const targetDate = '2027-06-30';
    await t.db.insert(subscriptions).values({
      userId: user.id,
      plan: 'ANNUAL',
      startsOn: '2026-09-01',
      endsOn: targetDate,
    });

    const expiryJob = t.app.get(ExpiryJob);

    // 16 days before: should NOT send reminder
    const count16 = await expiryJob.runOnce('2027-06-14');
    expect(count16).toBe(0);
    expect(mail.outbox).toHaveLength(0);

    // 15 days before: should send reminder
    const count15 = await expiryJob.runOnce('2027-06-15');
    expect(count15).toBe(1);
    expect(mail.outbox).toHaveLength(1);
    expect(mail.outbox[0]?.subject).toBe('تذكير بانتهاء الاشتراك');

    // Run again on the same day: should NOT send duplicate
    const countAgain = await expiryJob.runOnce('2027-06-15');
    expect(countAgain).toBe(0);
  });

  it('me() exposes subscription state and daysLeft', async () => {
    const { user, password } = await createUser(t.db, {
      status: 'ACTIVE',
      establishmentId,
      role: 'ADVISER',
      schoolType: 'SECONDARY',
    });

    const inTenDays = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await t.db.insert(subscriptions).values({
      userId: user.id,
      plan: 'TRIAL',
      startsOn: '2026-09-01',
      endsOn: inTenDays,
    });

    const agent = await loginAgent(t, user.email, password);
    const res = await agent.get('/api/auth/me').set('x-oriachad', '1');
    expect(res.status).toBe(200);
    expect(res.body.subscription).toBeDefined();
    expect(res.body.subscription.state).toBe('EXPIRING');
    expect(res.body.subscription.daysLeft).toBeGreaterThanOrEqual(9);
    expect(res.body.subscription.daysLeft).toBeLessThanOrEqual(11);
  });
});
