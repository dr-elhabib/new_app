import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { staffMembers, users } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { samples } from './support/sample-files';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('school profile & staff per year', () => {
  let t: TestApp;
  let establishmentId: number;
  let currentId: number;
  let pastId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);
    const years = await createCurrentYear(t);
    currentId = years.currentId;
    pastId = years.pastId;
  });


  it('adviser saves profile with logo and stamp; logo belonging to another adviser answers 404', async () => {
    const { user: userA, password: passA } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const { user: userB, password: passB } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });

    const agentA = await loginAgent(t, userA.email, passA);
    const agentB = await loginAgent(t, userB.email, passB);

    // Upload image as A
    const uploadResA = await agentA
      .post('/api/files?kind=IMAGE')
      .set('x-oriachad', '1')
      .attach('file', samples.png, 'logoA.png');
    expect(uploadResA.status).toBe(201);
    const logoIdA = uploadResA.body.id;

    // Upload image as B
    const uploadResB = await agentB
      .post('/api/files?kind=IMAGE')
      .set('x-oriachad', '1')
      .attach('file', samples.png, 'logoB.png');
    expect(uploadResB.status).toBe(201);
    const logoIdB = uploadResB.body.id;

    // A tries to use B's logo -> 404
    const hijackRes = await agentA
      .put('/api/profile')
      .set('x-oriachad', '1')
      .send({
        regime: 'DEMI_PENSION',
        phone: '0555123456',
        email: 'school@test.dz',
        address: 'شارع فلسطين',
        logoFileId: logoIdB,
      });
    expect(hijackRes.status).toBe(404);

    // A saves with own logo
    const saveRes = await agentA
      .put('/api/profile')
      .set('x-oriachad', '1')
      .send({
        regime: 'DEMI_PENSION',
        phone: '0555123456',
        email: 'school@test.dz',
        address: 'شارع فلسطين',
        logoFileId: logoIdA,
      });
    expect(saveRes.status).toBe(200);

    const getRes = await agentA.get('/api/profile').set('x-oriachad', '1');
    expect(getRes.status).toBe(200);
    expect(getRes.body.regime).toBe('DEMI_PENSION');
    expect(getRes.body.phone).toBe('0555123456');
    expect(getRes.body.address).toBe('شارع فلسطين');
    expect(getRes.body.logoFileId).toBe(logoIdA);
  });

  it('staff is per year', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });

    const agent = await loginAgent(t, user.email, password);

    // Add director in current year
    const createRes = await agent
      .post('/api/staff')
      .set('x-oriachad', '1')
      .send({
        role: 'DIRECTOR',
        fullName: 'أحمد العربي',
        phone: '0666112233',
        email: 'director@test.dz',
      });
    expect(createRes.status).toBe(201);

    // Current year should list 1 staff member
    const currentList = await agent.get('/api/staff').set('x-oriachad', '1');
    expect(currentList.status).toBe(200);
    expect(currentList.body).toHaveLength(1);
    expect(currentList.body[0].fullName).toBe('أحمد العربي');

    // Past year should list 0 staff members
    const pastList = await agent
      .get('/api/staff')
      .set('x-oriachad', '1')
      .set('x-school-year', String(pastId));
    expect(pastList.status).toBe(200);
    expect(pastList.body).toEqual([]);
  });

  it('copy-from-previous copies last year\'s staff once (second call -> 409)', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });

    const agent = await loginAgent(t, user.email, password);

    // Insert staff in past year directly
    await t.db.insert(staffMembers).values([
      {
        adviserId: user.id,
        schoolYearId: pastId,
        role: 'DIRECTOR',
        fullName: 'المدير السابق',
        phone: '0555000000',
        email: 'past-director@test.dz',
      },
      {
        adviserId: user.id,
        schoolYearId: pastId,
        role: 'SUPERVISOR',
        fullName: 'المشرف السابق',
      },
    ]);

    // Copy from previous
    const copyRes = await agent
      .post('/api/staff/copy-from-previous')
      .set('x-oriachad', '1')
      .send({});
    expect(copyRes.status).toBe(200);
    expect(copyRes.body.copied).toBe(2);

    // Verify current year has the 2 staff members
    const currentList = await agent.get('/api/staff').set('x-oriachad', '1');
    expect(currentList.status).toBe(200);
    expect(currentList.body).toHaveLength(2);

    // Second call -> 409 CONFLICT
    const secondCopy = await agent
      .post('/api/staff/copy-from-previous')
      .set('x-oriachad', '1')
      .send({});
    expect(secondCopy.status).toBe(409);
    expect(secondCopy.body.code).toBe('CONFLICT');
  });

  it('print header carries director name and logo url', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    // Upload logo
    const uploadRes = await agent
      .post('/api/files?kind=IMAGE')
      .set('x-oriachad', '1')
      .attach('file', samples.png, 'school-logo.png');
    const logoId = uploadRes.body.id;

    // Save profile with logo
    await agent
      .put('/api/profile')
      .set('x-oriachad', '1')
      .send({
        regime: 'EXTERNAT',
        logoFileId: logoId,
      });

    // Add director
    await agent
      .post('/api/staff')
      .set('x-oriachad', '1')
      .send({
        role: 'DIRECTOR',
        fullName: 'الأستاذ بن علي',
      });

    const headerRes = await agent.get('/api/profile/print-header').set('x-oriachad', '1');
    expect(headerRes.status).toBe(200);
    expect(headerRes.body.directorName).toBe('الأستاذ بن علي');
    expect(headerRes.body.logoUrl).toContain(`/api/files/${logoId}`);
    expect(headerRes.body.wilaya).toBeDefined();
    expect(headerRes.body.establishmentName).toBeDefined();
  });

  it('expectOwnerIsolation on PATCH /api/staff/:id', async () => {
    const { user: userA, password: passA } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const { user: userB, password: passB } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });

    const agentA = await loginAgent(t, userA.email, passA);
    const agentB = await loginAgent(t, userB.email, passB);

    const createRes = await agentA
      .post('/api/staff')
      .set('x-oriachad', '1')
      .send({
        role: 'SUPERVISOR',
        fullName: 'مشرف أ',
      });
    const staffId = createRes.body.id;

    // B tries to patch A's staff -> 404
    const patchRes = await agentB
      .patch(`/api/staff/${staffId}`)
      .set('x-oriachad', '1')
      .send({ fullName: 'مشرف مقرصن' });
    expect(patchRes.status).toBe(404);
  });
});
