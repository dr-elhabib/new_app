import type { SpecialtyView } from '@oriachad/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { createEstablishment, createUser, loginAgent } from './support/users';

describe('specialties catalogue and admin endpoints', () => {
  let t: TestApp;
  let establishmentId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);
  });

  it('admin creates ENG_TEST and GET /api/specialties contains it', async () => {
    const admin = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      schoolType: null,
    });
    const adviser = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });

    const adminAgent = await loginAgent(t, admin.user.email, admin.password);
    const adviserAgent = await loginAgent(t, adviser.user.email, adviser.password);

    const createRes = await adminAgent
      .post('/api/admin/specialties')
      .set('x-oriachad', '1')
      .send({
        streamCode: 'TM',
        code: 'ENG_TEST',
        nameAr: 'هندسة تجريبية',
        nameVariants: ['هندسة تجريبية', 'تجريبية'],
        orderIndex: 99,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toMatchObject({
      code: 'ENG_TEST',
      streamCode: 'TM',
      nameAr: 'هندسة تجريبية',
      nameVariants: ['هندسة تجريبية', 'تجريبية'],
      orderIndex: 99,
      retired: false,
    });

    const listRes = await adviserAgent.get('/api/specialties').set('x-oriachad', '1');
    expect(listRes.status).toBe(200);
    const items = listRes.body as SpecialtyView[];
    expect(items.some((s) => s.code === 'ENG_TEST')).toBe(true);
  });

  it('adviser gets 403 on POST /api/admin/specialties and admin routes', async () => {
    const adviser = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const adviserAgent = await loginAgent(t, adviser.user.email, adviser.password);

    const postRes = await adviserAgent
      .post('/api/admin/specialties')
      .set('x-oriachad', '1')
      .send({
        streamCode: 'TM',
        code: 'ENG_FORBIDDEN',
        nameAr: 'ممنوع',
        nameVariants: ['ممنوع'],
        orderIndex: 10,
      });
    expect(postRes.status).toBe(403);

    const adminListRes = await adviserAgent.get('/api/admin/specialties').set('x-oriachad', '1');
    expect(adminListRes.status).toBe(403);
  });

  it('retired specialty is missing from GET /api/specialties and present in GET /api/admin/specialties', async () => {
    const admin = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      schoolType: null,
    });
    const adviser = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });

    const adminAgent = await loginAgent(t, admin.user.email, admin.password);
    const adviserAgent = await loginAgent(t, adviser.user.email, adviser.password);

    const createRes = await adminAgent
      .post('/api/admin/specialties')
      .set('x-oriachad', '1')
      .send({
        streamCode: 'LE',
        code: 'LANG_RET',
        nameAr: 'لغة متقاعدة',
        nameVariants: ['لغة متقاعدة'],
        orderIndex: 50,
      });
    expect(createRes.status).toBe(201);
    const createdId = (createRes.body as SpecialtyView).id;

    const retireRes = await adminAgent
      .post(`/api/admin/specialties/${createdId}/retire`)
      .set('x-oriachad', '1');
    expect(retireRes.status).toBe(200);
    expect((retireRes.body as SpecialtyView).retired).toBe(true);

    const adviserListRes = await adviserAgent.get('/api/specialties').set('x-oriachad', '1');
    expect(adviserListRes.status).toBe(200);
    expect((adviserListRes.body as SpecialtyView[]).some((s) => s.id === createdId)).toBe(false);

    const adminListRes = await adminAgent.get('/api/admin/specialties').set('x-oriachad', '1');
    expect(adminListRes.status).toBe(200);
    const found = (adminListRes.body as SpecialtyView[]).find((s) => s.id === createdId);
    expect(found).toBeDefined();
    expect(found?.retired).toBe(true);
  });

  it('duplicate code returns 409', async () => {
    const admin = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      schoolType: null,
    });
    const adminAgent = await loginAgent(t, admin.user.email, admin.password);

    const payload = {
      streamCode: 'TM',
      code: 'ENG_DUP',
      nameAr: 'هندسة مكررة',
      nameVariants: ['هندسة مكررة'],
      orderIndex: 20,
    };

    const first = await adminAgent
      .post('/api/admin/specialties')
      .set('x-oriachad', '1')
      .send(payload);
    expect(first.status).toBe(201);

    const second = await adminAgent
      .post('/api/admin/specialties')
      .set('x-oriachad', '1')
      .send({ ...payload, nameAr: 'اسم آخر' });
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('CONFLICT');
  });

  it('admin updates a specialty and gets 404 for unknown id', async () => {
    const admin = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      schoolType: null,
    });
    const adminAgent = await loginAgent(t, admin.user.email, admin.password);

    const createRes = await adminAgent
      .post('/api/admin/specialties')
      .set('x-oriachad', '1')
      .send({
        streamCode: 'TM',
        code: 'ENG_UPD',
        nameAr: 'قبل التعديل',
        nameVariants: ['قبل التعديل'],
        orderIndex: 30,
      });
    expect(createRes.status).toBe(201);
    const id = (createRes.body as SpecialtyView).id;

    const patchRes = await adminAgent
      .patch(`/api/admin/specialties/${id}`)
      .set('x-oriachad', '1')
      .send({
        streamCode: 'LE',
        code: 'ENG_UPD_2',
        nameAr: 'بعد التعديل',
        nameVariants: ['بعد التعديل', 'تعديل'],
        orderIndex: 31,
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body).toMatchObject({
      id,
      streamCode: 'LE',
      code: 'ENG_UPD_2',
      nameAr: 'بعد التعديل',
      nameVariants: ['بعد التعديل', 'تعديل'],
      orderIndex: 31,
    });

    const missingRes = await adminAgent
      .patch('/api/admin/specialties/999999')
      .set('x-oriachad', '1')
      .send({
        streamCode: 'TM',
        code: 'NOPE',
        nameAr: 'غير موجود',
        nameVariants: ['غير موجود'],
        orderIndex: 1,
      });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.code).toBe('NOT_FOUND');
  });
});
