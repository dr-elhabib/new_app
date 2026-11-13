import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { createEstablishment, createUser, loginAgent } from './support/users';

describe('Reference Cards Editor & Publishing (2.12)', () => {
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

  it('admin creates a card with 3 dependent steps', async () => {
    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, admin.email, adminPass);

    const res = await agent.post('/api/admin/cards').send({
      code: 'CARD_ORIENT_1',
      titleAr: 'بطاقة التوجيه الأولى',
      category: 'ORIENTATION',
      audience: 'SECONDARY',
      isPermanent: false,
      defaultStartOffsetDays: 10,
      defaultDurationDays: 15,
      steps: [
        {
          position: 1,
          titleAr: 'الخطوة الأولى: الاطلاع على الدليل',
          kind: 'MANUAL',
          target: null,
          dependsOnPositions: [],
        },
        {
          position: 2,
          titleAr: 'الخطوة الثانية: تحميل استمارة الرغبات',
          kind: 'DOWNLOAD',
          target: 'template-wishes.pdf',
          dependsOnPositions: [1],
        },
        {
          position: 3,
          titleAr: 'الخطوة الثالثة: فتح تحليل الرغبات',
          kind: 'OPEN_ANALYSIS',
          target: 'GUIDANCE_PATHWAY',
          dependsOnPositions: [1, 2],
        },
      ],
    });

    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.version).toBe(1);
    expect(res.body.publishedVersion).toBeNull();
    expect(res.body.steps).toHaveLength(3);
  });

  it('cyclic steps rejected with 400 STEP_CYCLE', async () => {
    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, admin.email, adminPass);

    const res = await agent.post('/api/admin/cards').send({
      code: 'CARD_CYCLIC',
      titleAr: 'بطاقة دائرية',
      category: 'TEST',
      audience: 'ALL',
      steps: [
        {
          position: 1,
          titleAr: '1',
          kind: 'MANUAL',
          dependsOnPositions: [2],
        },
        {
          position: 2,
          titleAr: '2',
          kind: 'MANUAL',
          dependsOnPositions: [1],
        },
      ],
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('STEP_CYCLE');
  });

  it('edit after publish bumps version to 2 once', async () => {
    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, admin.email, adminPass);

    // 1. Create card
    const createRes = await agent.post('/api/admin/cards').send({
      code: 'CARD_VER',
      titleAr: 'بطاقة إصدارات',
      category: 'TEST',
      audience: 'ALL',
      steps: [
        {
          position: 1,
          titleAr: 'خطوة',
          kind: 'MANUAL',
          dependsOnPositions: [],
        },
      ],
    });
    const cardId = createRes.body.id;
    expect(createRes.body.version).toBe(1);

    // 2. Publish card
    const pubRes = await agent.post(`/api/admin/cards/${cardId}/publish`).send({
      noteAr: 'الإصدار الأولي',
      target: { kind: 'ALL' },
    });
    expect(pubRes.status).toBe(200);

    const afterPub = await agent.get(`/api/admin/cards/${cardId}`);
    expect(afterPub.body.version).toBe(1);
    expect(afterPub.body.publishedVersion).toBe(1);

    // 3. Edit card -> version bumps to 2 (publishedVersion + 1)
    const edit1 = await agent.put(`/api/admin/cards/${cardId}`).send({
      titleAr: 'بطاقة إصدارات معدلة',
      category: 'TEST',
      audience: 'ALL',
      steps: [
        {
          position: 1,
          titleAr: 'خطوة معدلة',
          kind: 'MANUAL',
          dependsOnPositions: [],
        },
      ],
    });
    expect(edit1.status).toBe(200);
    expect(edit1.body.version).toBe(2);
    expect(edit1.body.publishedVersion).toBe(1);

    // 4. Second edit before next publish keeps version 2
    const edit2 = await agent.put(`/api/admin/cards/${cardId}`).send({
      titleAr: 'بطاقة إصدارات معدلة ثانية',
      category: 'TEST',
      audience: 'ALL',
      steps: [
        {
          position: 1,
          titleAr: 'خطوة معدلة ثانية',
          kind: 'MANUAL',
          dependsOnPositions: [],
        },
      ],
    });
    expect(edit2.status).toBe(200);
    expect(edit2.body.version).toBe(2);
    expect(edit2.body.publishedVersion).toBe(1);
  });

  it('publish to SECONDARY records the publication and changelog', async () => {
    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, admin.email, adminPass);

    const createRes = await agent.post('/api/admin/cards').send({
      code: 'CARD_SEC',
      titleAr: 'بطاقة الثانوي',
      category: 'SECONDARY',
      audience: 'SECONDARY',
      steps: [
        {
          position: 1,
          titleAr: 'خطوة ثانوي',
          kind: 'MANUAL',
          dependsOnPositions: [],
        },
      ],
    });
    const cardId = createRes.body.id;

    const pubRes = await agent.post(`/api/admin/cards/${cardId}/publish`).send({
      noteAr: 'نشر للثانوي',
      target: { kind: 'SCHOOL_TYPE', schoolType: 'SECONDARY' },
    });
    expect(pubRes.status).toBe(200);
    expect(pubRes.body).toEqual({ copied: 0, notified: 0, skipped: 0 });

    const card = await agent.get(`/api/admin/cards/${cardId}`);
    expect(card.body.publishedVersion).toBe(1);
    expect(card.body.changelog).toHaveLength(1);
    expect(card.body.changelog[0].noteAr).toBe('نشر للثانوي');
  });

  it('adviser gets 403', async () => {
    const { user: adviser, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, adviser.email, password);

    const res = await agent.get('/api/admin/cards');
    expect(res.status).toBe(403);
  });
});
