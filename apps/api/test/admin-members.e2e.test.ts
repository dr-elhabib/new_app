import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { auditLog, establishments, users } from '../src/db/schema/index';
import { MailService } from '../src/mail/mail.service';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('admin members queue', () => {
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

  it('adviser gets 403 FORBIDDEN on the members queue', async () => {
    const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE' });
    const agent = await loginAgent(t, user.email, password);

    const res = await agent.get('/api/admin/members').set('x-oriachad', '1');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('admin lists pending members filtered by wilaya', async () => {
    const { user: adminUser, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const admin = await loginAgent(t, adminUser.email, adminPass);

    // Create 2 establishments in different wilayas
    const [estOran] = await t.db
      .insert(establishments)
      .values({ name: 'ثانوية وهران', schoolType: 'SECONDARY', wilaya: 'Oran', commune: 'Oran' })
      .returning();
    const [estAlger] = await t.db
      .insert(establishments)
      .values({ name: 'ثانوية الجزائر', schoolType: 'SECONDARY', wilaya: 'Alger', commune: 'Alger Centre' })
      .returning();

    await createUser(t.db, {
      status: 'PENDING',
      establishmentId: estOran?.id,
      email: 'oran.pending@test.local',
    });
    await createUser(t.db, {
      status: 'PENDING',
      establishmentId: estAlger?.id,
      email: 'alger.pending@test.local',
    });

    const res = await admin
      .get('/api/admin/members')
      .query({ status: 'PENDING', wilaya: 'Oran' })
      .set('x-oriachad', '1');

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]?.email).toBe('oran.pending@test.local');
    expect(res.body.items[0]?.wilaya).toBe('Oran');
    expect(res.body.total).toBe(1);
  });

  it('bulk activation activates only PENDING users and writes one audit row each', async () => {
    const { user: adminUser, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const admin = await loginAgent(t, adminUser.email, adminPass);

    const { user: p1 } = await createUser(t.db, { status: 'PENDING', establishmentId });
    const { user: p2 } = await createUser(t.db, { status: 'PENDING', establishmentId });
    const { user: r1 } = await createUser(t.db, { status: 'REJECTED', establishmentId });

    const res = await admin
      .post('/api/admin/members/activate')
      .set('x-oriachad', '1')
      .send({ userIds: [p1.id, p2.id, r1.id] });

    expect(res.status).toBe(200);
    expect(res.body.activated).toBe(2);

    const [u1] = await t.db.select().from(users).where(eq(users.id, p1.id));
    const [u2] = await t.db.select().from(users).where(eq(users.id, p2.id));
    const [u3] = await t.db.select().from(users).where(eq(users.id, r1.id));

    expect(u1?.status).toBe('ACTIVE');
    expect(u2?.status).toBe('ACTIVE');
    expect(u3?.status).toBe('REJECTED'); // rejected unchanged

    const audits = await t.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, 'MEMBER_ACTIVATED'));
    expect(audits).toHaveLength(2);
    expect(audits.map((a) => a.targetId)).toEqual(
      expect.arrayContaining([String(p1.id), String(p2.id)]),
    );

    const activationMails = mail.outbox.filter((m) => m.subject === 'تم تفعيل حسابك');
    expect(activationMails).toHaveLength(2);
    expect(activationMails.map((m) => m.to)).toEqual(
      expect.arrayContaining([p1.email, p2.email]),
    );
  });

  it('reject saves the reason, audits and mails', async () => {
    const { user: adminUser, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const admin = await loginAgent(t, adminUser.email, adminPass);

    const { user: target } = await createUser(t.db, { status: 'PENDING', establishmentId });

    const res = await admin
      .post(`/api/admin/members/${target.id}/reject`)
      .set('x-oriachad', '1')
      .send({ reason: 'شهادة العمل غير واضحة المعالم' });

    expect(res.status).toBe(204);

    const [dbUser] = await t.db.select().from(users).where(eq(users.id, target.id));
    expect(dbUser?.status).toBe('REJECTED');
    expect(dbUser?.rejectionReason).toBe('شهادة العمل غير واضحة المعالم');

    const audits = await t.db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.action, 'MEMBER_REJECTED'), eq(auditLog.targetId, String(target.id))));
    expect(audits).toHaveLength(1);

    const rejectMails = mail.outbox.filter((m) => m.subject === 'تعذّر قبول طلب التسجيل');
    expect(rejectMails).toHaveLength(1);
    expect(rejectMails[0]?.to).toBe(target.email);
    expect(rejectMails[0]?.text).toContain('شهادة العمل غير واضحة المعالم');
  });

  it('activated user can call adviser routes', async () => {
    const { user: adminUser, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const admin = await loginAgent(t, adminUser.email, adminPass);

    const { user, password } = await createUser(t.db, {
      status: 'PENDING',
      establishmentId,
      role: 'ADVISER',
      schoolType: 'SECONDARY',
    });

    // Before activation
    const adviserAgent = await loginAgent(t, user.email, password);
    const resBefore = await adviserAgent.get('/api/imports').set('x-oriachad', '1');
    expect(resBefore.status).toBe(403);
    expect(resBefore.body.code).toBe('ACCOUNT_NOT_ACTIVE');

    // Activate
    await admin
      .post('/api/admin/members/activate')
      .set('x-oriachad', '1')
      .send({ userIds: [user.id] });

    // After activation, need to re-login to pick up ACTIVE status or auth guard checks db user
    const resAfter = await adviserAgent.get('/api/imports').set('x-oriachad', '1');
    expect(resAfter.status).toBe(200);
  });

  it('suspended user cannot sign in', async () => {
    const { user: adminUser, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const admin = await loginAgent(t, adminUser.email, adminPass);

    const { user, password } = await createUser(t.db, { status: 'ACTIVE', role: 'ADVISER' });

    // Suspend
    const suspendRes = await admin
      .post(`/api/admin/members/${user.id}/suspend`)
      .set('x-oriachad', '1');
    expect(suspendRes.status).toBe(204);

    const [dbUser] = await t.db.select().from(users).where(eq(users.id, user.id));
    expect(dbUser?.status).toBe('SUSPENDED');

    // Try login
    const loginRes = await t
      .http()
      .post('/api/auth/login')
      .set('x-oriachad', '1')
      .send({ email: user.email, password });
    expect(loginRes.status).toBe(403);
    expect(loginRes.body.code).toBe('ACCOUNT_NOT_ACTIVE');

    // Reinstate
    const reinstateRes = await admin
      .post(`/api/admin/members/${user.id}/reinstate`)
      .set('x-oriachad', '1');
    expect(reinstateRes.status).toBe(204);

    // Try login again
    const loginRes2 = await t
      .http()
      .post('/api/auth/login')
      .set('x-oriachad', '1')
      .send({ email: user.email, password });
    expect(loginRes2.status).toBe(200);
  });

  it('admin can toggle canEditPastYears on a member', async () => {
    const { user: adminUser, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const admin = await loginAgent(t, adminUser.email, adminPass);

    const { user: adviser } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });

    // Enable past year editing
    const enableRes = await admin
      .post(`/api/admin/members/${adviser.id}/past-year-edit`)
      .set('x-oriachad', '1')
      .send({ enabled: true });

    expect(enableRes.status).toBe(200);
    expect(enableRes.body).toEqual({ canEditPastYears: true });

    const [u1] = await t.db.select().from(users).where(eq(users.id, adviser.id));
    expect(u1?.canEditPastYears).toBe(true);

    const [audit1] = await t.db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.targetId, String(adviser.id)), eq(auditLog.action, 'MEMBER_PAST_YEAR_EDIT_ENABLED')));
    expect(audit1).toBeDefined();

    // Disable past year editing
    const disableRes = await admin
      .post(`/api/admin/members/${adviser.id}/past-year-edit`)
      .set('x-oriachad', '1')
      .send({ enabled: false });

    expect(disableRes.status).toBe(200);
    expect(disableRes.body).toEqual({ canEditPastYears: false });

    const [u2] = await t.db.select().from(users).where(eq(users.id, adviser.id));
    expect(u2?.canEditPastYears).toBe(false);

    const [audit2] = await t.db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.targetId, String(adviser.id)), eq(auditLog.action, 'MEMBER_PAST_YEAR_EDIT_DISABLED')));
    expect(audit2).toBeDefined();
  });

  it('admin fetches full member details including establishment, and gets 404 for unknown id', async () => {
    const { user: adminUser, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const admin = await loginAgent(t, adminUser.email, adminPass);

    const { user: adviser } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'REJECTED',
      establishmentId,
      email: 'detail.adviser@test.local',
    });

    const res = await admin
      .get(`/api/admin/members/${adviser.id}`)
      .set('x-oriachad', '1');

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(adviser.id);
    expect(res.body.email).toBe('detail.adviser@test.local');
    expect(res.body.establishment).not.toBeNull();
    expect(res.body.establishment.id).toBe(establishmentId);
    expect(res.body.passwordHash).toBeUndefined();

    const notFound = await admin
      .get('/api/admin/members/999999')
      .set('x-oriachad', '1');
    expect(notFound.status).toBe(404);
  });

  it('admin lists all adviser statuses by default and when status=ALL', async () => {
    const { user: adminUser, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const admin = await loginAgent(t, adminUser.email, adminPass);

    await createUser(t.db, { status: 'PENDING', establishmentId, email: 'all.pending@test.local' });
    await createUser(t.db, { status: 'ACTIVE', establishmentId, email: 'all.active@test.local' });
    await createUser(t.db, { status: 'REJECTED', establishmentId, email: 'all.rejected@test.local' });

    const defaultRes = await admin.get('/api/admin/members').set('x-oriachad', '1');
    expect(defaultRes.status).toBe(200);
    expect(defaultRes.body.total).toBe(3);

    const allRes = await admin
      .get('/api/admin/members')
      .query({ status: 'ALL' })
      .set('x-oriachad', '1');
    expect(allRes.status).toBe(200);
    expect(allRes.body.total).toBe(3);
  });
});
