import { eq } from 'drizzle-orm';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MailService } from '../src/mail/mail.service';
import { establishments, users } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createUser, loginAgent } from './support/users';

const FIXTURES_DIR = path.resolve(__dirname, 'fixtures');

describe('sign-up, attestation upload, and account status', () => {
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

    const [est] = await t.db
      .insert(establishments)
      .values({
        name: 'ثانوية الاختبار',
        schoolType: 'SECONDARY',
        wilaya: 'Oran',
        commune: 'Oran',
      })
      .returning();
    if (!est) throw new Error('establishment insert failed');
    establishmentId = est.id;
  });

  it('sign-up creates a PENDING adviser and mails تم استلام طلب التسجيل', async () => {
    const payload = {
      fullName: 'أمينة بن علي',
      phone: '0551234567',
      email: 'amina@test.local',
      password: 'Passw0rd-valid',
      establishmentId,
      schoolType: 'SECONDARY',
    };

    const res = await t
      .http()
      .post('/api/auth/sign-up')
      .set('x-oriachad', '1')
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('amina@test.local');
    expect(res.body.user.status).toBe('PENDING');

    const [dbUser] = await t.db
      .select()
      .from(users)
      .where(eq(users.email, 'amina@test.local'));
    expect(dbUser?.status).toBe('PENDING');

    expect(mail.outbox).toHaveLength(1);
    expect(mail.outbox[0]?.to).toBe('amina@test.local');
    expect(mail.outbox[0]?.subject).toBe('تم استلام طلب التسجيل');
  });

  it('sign-up rejects a school type that differs from the establishment', async () => {
    const payload = {
      fullName: 'أمينة بن علي',
      phone: '0551234567',
      email: 'amina@test.local',
      password: 'Passw0rd-valid',
      establishmentId,
      schoolType: 'MIDDLE',
    };

    const res = await t
      .http()
      .post('/api/auth/sign-up')
      .set('x-oriachad', '1')
      .send(payload);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
    expect(res.body.field).toBe('schoolType');
  });

  it('sign-up with an existing email answers 409 EMAIL_TAKEN', async () => {
    await createUser(t.db, { email: 'exists@test.local' });

    const payload = {
      fullName: 'أمينة بن علي',
      phone: '0551234567',
      email: 'exists@test.local',
      password: 'Passw0rd-valid',
      establishmentId,
      schoolType: 'SECONDARY',
    };

    const res = await t
      .http()
      .post('/api/auth/sign-up')
      .set('x-oriachad', '1')
      .send(payload);

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('EMAIL_TAKEN');
  });

  it('pending adviser uploads attestation and status shows it', async () => {
    const { user, password } = await createUser(t.db, {
      status: 'PENDING',
      establishmentId,
      schoolType: 'SECONDARY',
    });
    const agent = await loginAgent(t, user.email, password);

    const filePath = path.join(FIXTURES_DIR, 'tiny.pdf');
    const uploadRes = await agent
      .post('/api/files?kind=ATTESTATION')
      .set('x-oriachad', '1')
      .attach('file', filePath);
    expect(uploadRes.status).toBe(201);
    const fileId = uploadRes.body.id;

    const putRes = await agent
      .put('/api/auth/attestation')
      .set('x-oriachad', '1')
      .send({ fileId });
    expect(putRes.status).toBe(204);

    const statusRes = await agent.get('/api/auth/status').set('x-oriachad', '1');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body).toEqual({
      status: 'PENDING',
      rejectionReason: null,
      establishmentName: 'ثانوية الاختبار',
      hasAttestation: true,
    });
  });

  it('rejected adviser who re-uploads goes back to PENDING with reason cleared', async () => {
    const { user, password } = await createUser(t.db, {
      status: 'REJECTED',
      establishmentId,
      schoolType: 'SECONDARY',
    });
    // Set a rejection reason in DB
    await t.db
      .update(users)
      .set({ rejectionReason: 'شهادة غير واضحة' })
      .where(eq(users.id, user.id));

    const agent = await loginAgent(t, user.email, password);

    const filePath = path.join(FIXTURES_DIR, 'tiny.pdf');
    const uploadRes = await agent
      .post('/api/files?kind=ATTESTATION')
      .set('x-oriachad', '1')
      .attach('file', filePath);
    expect(uploadRes.status).toBe(201);
    const fileId = uploadRes.body.id;

    const putRes = await agent
      .put('/api/auth/attestation')
      .set('x-oriachad', '1')
      .send({ fileId });
    expect(putRes.status).toBe(204);

    const statusRes = await agent.get('/api/auth/status').set('x-oriachad', '1');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body).toEqual({
      status: 'PENDING',
      rejectionReason: null,
      establishmentName: 'ثانوية الاختبار',
      hasAttestation: true,
    });
  });

  it('attestation of another user answers 404', async () => {
    const { user: userA, password: passA } = await createUser(t.db, {
      status: 'PENDING',
      establishmentId,
    });
    const { user: userB, password: passB } = await createUser(t.db, {
      status: 'PENDING',
      establishmentId,
    });

    const agentA = await loginAgent(t, userA.email, passA);
    const agentB = await loginAgent(t, userB.email, passB);

    const filePath = path.join(FIXTURES_DIR, 'tiny.pdf');
    const uploadRes = await agentA
      .post('/api/files?kind=ATTESTATION')
      .set('x-oriachad', '1')
      .attach('file', filePath);
    expect(uploadRes.status).toBe(201);
    const fileIdA = uploadRes.body.id;

    const putRes = await agentB
      .put('/api/auth/attestation')
      .set('x-oriachad', '1')
      .send({ fileId: fileIdA });
    expect(putRes.status).toBe(404);
  });

  it('pending adviser gets ACCOUNT_NOT_ACTIVE on adviser routes', async () => {
    const { user, password } = await createUser(t.db, {
      status: 'PENDING',
      establishmentId,
      schoolType: 'SECONDARY',
    });
    const agent = await loginAgent(t, user.email, password);

    const res = await agent.get('/api/imports').set('x-oriachad', '1');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_NOT_ACTIVE');
  });

  it('establishment cascade lists wilaya → commune → establishments', async () => {
    await t.db.insert(establishments).values([
      { name: 'متوسطة وهران', schoolType: 'MIDDLE', wilaya: 'Oran', commune: 'Oran' },
      { name: 'ثانوية عين الترك', schoolType: 'SECONDARY', wilaya: 'Oran', commune: 'Aïn El Turk' },
      { name: 'ثانوية الجزائر', schoolType: 'SECONDARY', wilaya: 'Alger', commune: 'Alger Centre' },
    ]);

    const resWilayas = await t.http().get('/api/establishments/wilayas');
    expect(resWilayas.status).toBe(200);
    expect(resWilayas.body).toEqual(['Alger', 'Oran']);

    const resCommunes = await t
      .http()
      .get('/api/establishments/communes')
      .query({ wilaya: 'Oran' });
    expect(resCommunes.status).toBe(200);
    expect(resCommunes.body).toEqual(['Aïn El Turk', 'Oran']);

    const resEst = await t
      .http()
      .get('/api/establishments')
      .query({ wilaya: 'Oran', commune: 'Oran', schoolType: 'SECONDARY' });
    expect(resEst.status).toBe(200);
    expect(resEst.body).toHaveLength(1);
    expect(resEst.body[0]?.name).toBe('ثانوية الاختبار');
  });
});
