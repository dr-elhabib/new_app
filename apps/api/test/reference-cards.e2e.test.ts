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
      runMonth: 10,
      runWeek: 2,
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

  it('reference card CRUD includes lookup data and link endpoints', async () => {
    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, admin.email, adminPass);

    const cat = await agent
      .post('/api/admin/tc-categories')
      .send({ nameAr: 'توجيه', code: 'ORIENT', nameEn: 'Orientation' });
    const aud = await agent.post('/api/admin/audiences').send({ nameAr: 'التلاميذ' });
    const obj = await agent.post('/api/admin/general-objectives').send({ contentAr: 'هدف عام' });
    const ht = await agent
      .post('/api/admin/human-tools')
      .send({ firstName: 'علي', lastName: 'محمد' });
    const offCat = await agent
      .post('/api/admin/official-text-categories')
      .send({ nameAr: 'مناشير' });
    const offText = await agent.post('/api/admin/official-texts').send({
      number: '99/2024',
      titleAr: 'منشور',
      date: '2024-01-01',
      categoryId: offCat.body.id,
    });
    const diag = await agent.post('/api/admin/diagnoses').send({
      categoryAr: 'عام',
      titleAr: 'تشخيص صعوبة',
      descriptionAr: 'وصف',
      supports: [],
      legalProcedures: [],
      directions: [],
    });

    const card = await agent.post('/api/admin/cards').send({
      code: 'CARD_1',
      titleAr: 'بطاقة شاملة',
      categoryId: cat.body.id,
      audience: 'ALL',
      timeType: 'PERMANENT',
      materielToots: 'أدوات مادية',
      feedback: 'ملاحظات وتغذية راجعة',
      image: 'https://example.com/image.png',
      steps: [],
      audienceIds: [aud.body.id],
      objectiveIds: [obj.body.id],
      humanToolIds: [ht.body.id],
      diagnosisIds: [diag.body.id],
      officialTextIds: [offText.body.id],
    });

    expect(card.status).toBe(201);
    expect(card.body.timeType).toBe('PERMANENT');
    expect(card.body.materielToots).toBe('أدوات مادية');
    expect(card.body.feedback).toBe('ملاحظات وتغذية راجعة');
    expect(card.body.image).toBe('https://example.com/image.png');
    expect(card.body.categoryLookup?.id).toBe(cat.body.id);
    expect(card.body.audiences).toHaveLength(1);
    expect(card.body.audiences[0].nameAr).toBe('التلاميذ');
    expect(card.body.objectives).toHaveLength(1);
    expect(card.body.humanTools).toHaveLength(1);
    expect(card.body.diagnoses).toHaveLength(1);
    expect(card.body.diagnoses[0].titleAr).toBe('تشخيص صعوبة');
    expect(card.body.officialTexts).toHaveLength(1);

    // Test explicit link endpoint
    const aud2 = await agent.post('/api/admin/audiences').send({ nameAr: 'المعلمون' });
    const linkRes = await agent
      .put(`/api/admin/cards/${card.body.id}/audiences`)
      .send({ ids: [aud.body.id, aud2.body.id] });
    expect(linkRes.status).toBe(200);
    expect(linkRes.body.audiences).toHaveLength(2);
  });

  it('backend automatically generates next code and supports creating card without code', async () => {
    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, admin.email, adminPass);

    const cat = await agent.post('/api/admin/tc-categories').send({
      nameAr: 'التقييم',
      code: 'TCE',
    });

    // 1. Test next-code endpoint
    const nextCodeRes = await agent.get('/api/admin/cards/next-code').query({
      categoryId: cat.body.id,
      audience: 'SECONDARY',
    });
    expect(nextCodeRes.status).toBe(200);
    expect(nextCodeRes.body.code).toMatch(/^TCES-\d{3}$/);

    // 2. Create card without specifying code in request body
    const createRes = await agent.post('/api/admin/cards').send({
      titleAr: 'بطاقة بدون كود مسبق',
      categoryId: cat.body.id,
      audience: 'SECONDARY',
      steps: [
        {
          position: 1,
          titleAr: 'خطوة أولى',
          kind: 'MANUAL',
          target: null,
          dependsOnPositions: [],
        },
      ],
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.code).toBe(nextCodeRes.body.code);

    // 3. Subsequent next-code query increments
    const nextCodeRes2 = await agent.get('/api/admin/cards/next-code').query({
      categoryId: cat.body.id,
      audience: 'SECONDARY',
    });
    expect(nextCodeRes2.status).toBe(200);
    const prevNum = parseInt(nextCodeRes.body.code.split('-')[1], 10);
    const newNum = parseInt(nextCodeRes2.body.code.split('-')[1], 10);
    expect(newNum).toBe(prevNum + 1);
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
