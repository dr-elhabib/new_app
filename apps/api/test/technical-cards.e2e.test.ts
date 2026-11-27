import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import {
  createEstablishment,
  createCurrentYear,
  createUser,
  loginAgent,
} from './support/users';
import type { Agent } from 'supertest';

describe('Adviser Technical Cards (2.13, 2.14)', () => {
  let t: TestApp;
  let establishmentId: number;
  let yearId: number;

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
    yearId = years.currentId;
  });

  async function createAdviser(schoolType: 'PRIMARY' | 'MIDDLE' | 'SECONDARY' = 'SECONDARY') {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
      schoolType,
    });
    const agent = await loginAgent(t, user.email, password);
    return { user, agent };
  }

  async function createAdmin() {
    const { user, password } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);
    return { user, agent };
  }

  async function publishCard(
    adminAgent: Agent,
    overrides?: Partial<{
      code: string;
      audience: string;
      titleAr: string;
      category: string;
    }>,
  ) {
    const createRes = await adminAgent.post('/api/admin/cards').send({
      code: overrides?.code ?? `CARD_${Date.now()}`,
      titleAr: overrides?.titleAr ?? 'بطاقة مرجعية',
      category: overrides?.category ?? 'ORIENTATION',
      audience: overrides?.audience ?? 'SECONDARY',
      isPermanent: false,
      runMonth: 10,
      runWeek: 2,
      steps: [
        { position: 1, titleAr: 'خطوة 1', kind: 'MANUAL', target: null, dependsOnPositions: [] },
        { position: 2, titleAr: 'خطوة 2', kind: 'MANUAL', target: null, dependsOnPositions: [1] },
      ],
    });
    expect(createRes.status).toBe(201);
    const cardId = createRes.body.id;

    const pubRes = await adminAgent.post(`/api/admin/cards/${cardId}/publish`).send({
      target: { kind: 'ALL' },
      noteAr: 'النشر الأول',
    });
    expect(pubRes.status).toBe(200);
    return { cardId, card: createRes.body };
  }

  it('activation copies SECONDARY and ALL cards, not MIDDLE', async () => {
    const { agent: adminAgent } = await createAdmin();

    await publishCard(adminAgent, { code: 'SEC_CARD', audience: 'SECONDARY' });
    await publishCard(adminAgent, { code: 'ALL_CARD', audience: 'ALL' });
    await publishCard(adminAgent, { code: 'MID_CARD', audience: 'MIDDLE' });

    // Create a new SECONDARY adviser (activation event fires)
    const { user: adviser, password: adviserPass } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'PENDING',
      establishmentId,
      schoolType: 'SECONDARY',
    });
    const adminForActivation = await createAdmin();
    await adminForActivation.agent
      .post('/api/admin/members/activate')
      .send({ userIds: [adviser.id] });

    const adviserAgent = await loginAgent(t, adviser.email, adviserPass);
    const listRes = await adviserAgent.get('/api/cards');
    expect(listRes.status).toBe(200);
    const titles = listRes.body.map((c: { titleAr: string }) => c.titleAr);
    expect(titles).toContain('بطاقة مرجعية');
    expect(listRes.body.length).toBe(2);
  });

  it('editing a step marks the copy modified and adds an origin badge', async () => {
    const { agent: adminAgent } = await createAdmin();
    const { agent } = await createAdviser();
    await publishCard(adminAgent, { code: 'MOD_TEST' });

    const listRes = await agent.get('/api/cards');
    expect(listRes.body.length).toBeGreaterThan(0);
    const card = listRes.body[0];
    expect(card.isModified).toBe(false);

    const detailRes = await agent.get(`/api/cards/${card.id}`);
    expect(detailRes.status).toBe(200);

    const updateRes = await agent.put(`/api/cards/${card.id}`).send({
      titleAr: detailRes.body.titleAr,
      steps: [
        {
          position: 1,
          titleAr: 'خطوة معدّلة',
          kind: 'MANUAL',
          target: null,
          dependsOnPositions: [],
        },
      ],
    });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.isModified).toBe(true);

    const afterList = await agent.get('/api/cards');
    const updated = afterList.body.find((c: { id: number }) => c.id === card.id);
    expect(updated.isModified).toBe(true);
  });

  it('publishing v2 updates unmodified copies and notifies modified ones', async () => {
    const { agent: adminAgent } = await createAdmin();
    const { agent: adviser1Agent } = await createAdviser();
    const { agent: adviser2Agent } = await createAdviser();
    const { cardId } = await publishCard(adminAgent, { code: 'V2_TEST', audience: 'ALL' });

    // adviser2 modifies their copy
    const list2 = await adviser2Agent.get('/api/cards');
    const copy2 = list2.body.find((c: { origin: string }) => c.origin === 'REFERENCE');
    const modRes = await adviser2Agent.put(`/api/cards/${copy2.id}`).send({
      titleAr: 'بطاقتي المعدّلة',
      steps: [
        { position: 1, titleAr: 'خطوتي', kind: 'MANUAL', target: null, dependsOnPositions: [] },
      ],
    });
    expect(modRes.status).toBe(200);

    // Admin updates the reference card
    const editRes = await adminAgent.put(`/api/admin/cards/${cardId}`).send({
      titleAr: 'بطاقة محدثة v2',
      category: 'ORIENTATION',
      audience: 'ALL',
      steps: [
        { position: 1, titleAr: 'خطوة v2', kind: 'MANUAL', target: null, dependsOnPositions: [] },
        { position: 2, titleAr: 'خطوة جديدة', kind: 'MANUAL', target: null, dependsOnPositions: [] },
      ],
    });
    expect(editRes.status).toBe(200);

    const pubRes = await adminAgent.post(`/api/admin/cards/${cardId}/publish`).send({
      target: { kind: 'ALL' },
      noteAr: 'التحديث الثاني',
    });
    expect(pubRes.status).toBe(200);
    expect(pubRes.body).toMatchObject({ copied: 1, notified: 1 });

    // adviser1 (unmodified) should have new steps
    const list1After = await adviser1Agent.get('/api/cards');
    const copy1After = list1After.body.find((c: { origin: string }) => c.origin === 'REFERENCE');
    const detail1 = await adviser1Agent.get(`/api/cards/${copy1After.id}`);
    expect(detail1.body.steps.length).toBe(2);
    expect(detail1.body.steps[0].titleAr).toBe('خطوة v2');

    // adviser2 (modified) should have updateAvailable flag
    const list2After = await adviser2Agent.get('/api/cards');
    const copy2After = list2After.body.find((c: { origin: string }) => c.origin === 'REFERENCE');
    expect(copy2After.updateAvailable).toBe(true);
  });

  it('card detail carries the update flag and the reference changelog for the reset confirm', async () => {
    const { agent: adminAgent } = await createAdmin();
    const { agent } = await createAdviser();
    const { cardId } = await publishCard(adminAgent, { code: 'LOG_TEST', audience: 'ALL' });
    const copy = (await agent.get('/api/cards')).body[0];
    await agent.put(`/api/cards/${copy.id}`).send({
      titleAr: 'معدلة',
      steps: [{ position: 1, titleAr: 'خاصة', kind: 'MANUAL', target: null, dependsOnPositions: [] }],
    });
    await adminAgent.put(`/api/admin/cards/${cardId}`).send({
      titleAr: 'v2',
      category: 'ORIENTATION',
      audience: 'ALL',
      steps: [{ position: 1, titleAr: 'v2', kind: 'MANUAL', target: null, dependsOnPositions: [] }],
    });
    await adminAgent
      .post(`/api/admin/cards/${cardId}/publish`)
      .send({ target: { kind: 'ALL' }, noteAr: 'التحديث الثاني' });

    const detail = await agent.get(`/api/cards/${copy.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.updateAvailable).toBe(true);
    expect(detail.body.changelog.map((c: { version: number; noteAr: string }) => c.noteAr)).toEqual([
      'النشر الأول',
      'التحديث الثاني',
    ]);

    const own = await agent
      .post('/api/cards')
      .send({ titleAr: 'خاصة بي', category: 'OTHER', steps: [] });
    const ownDetail = await agent.get(`/api/cards/${own.body.id}`);
    expect(ownDetail.body.updateAvailable).toBe(false);
    expect(ownDetail.body.changelog).toEqual([]);
  });

  it('reset restores reference steps', async () => {
    const { agent: adminAgent } = await createAdmin();
    const { agent } = await createAdviser();
    await publishCard(adminAgent, { code: 'RESET_TEST' });
    const list = await agent.get('/api/cards');
    const card = list.body[0];

    // Modify
    await agent.put(`/api/cards/${card.id}`).send({
      titleAr: 'معدلة',
      steps: [
        { position: 1, titleAr: 'خطوة خاصة', kind: 'MANUAL', target: null, dependsOnPositions: [] },
      ],
    });

    // Reset
    const resetRes = await agent.post(`/api/cards/${card.id}/reset-to-reference`);
    expect(resetRes.status).toBe(204);

    // Steps should be from the reference
    const detail = await agent.get(`/api/cards/${card.id}`);
    expect(detail.body.isModified).toBe(false);
    expect(detail.body.steps.length).toBe(2);
    expect(detail.body.steps[0].titleAr).toBe('خطوة 1');
  });

  it('own cards untouched by reset', async () => {
    const { agent } = await createAdviser();

    // Create an OWN card
    const createRes = await agent.post('/api/cards').send({
      titleAr: 'بطاقتي الخاصة',
      category: 'CUSTOM',
      isPermanent: false,
      steps: [
        { position: 1, titleAr: 'خطوة 1', kind: 'MANUAL', target: null, dependsOnPositions: [] },
      ],
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.origin).toBe('OWN');

    const resetRes = await agent.post(`/api/cards/${createRes.body.id}/reset-to-reference`);
    expect(resetRes.status).toBe(400);
  });

  it('clone keeps the source and is never auto-updated', async () => {
    const { agent: adminAgent } = await createAdmin();
    const { agent } = await createAdviser();
    const { cardId } = await publishCard(adminAgent, { code: 'CLONE_TEST' });
    const list = await agent.get('/api/cards');
    const refCard = list.body[0];

    const cloneRes = await agent.post(`/api/cards/${refCard.id}/clone`);
    expect(cloneRes.status).toBe(201);
    expect(cloneRes.body.origin).toBe('CLONE');
    expect(cloneRes.body.sourceCardId).toBeTruthy();

    // Publish v2 — clone should not change
    await adminAgent.put(`/api/admin/cards/${cardId}`).send({
      titleAr: 'v2 title',
      steps: [
        { position: 1, titleAr: 'v2 step', kind: 'MANUAL', target: null, dependsOnPositions: [] },
      ],
    });
    await adminAgent.post(`/api/admin/cards/${cardId}/publish`).send({
      target: { kind: 'ALL' },
      noteAr: 'v2 clone test',
    });

    const cloneAfter = await agent.get(`/api/cards/${cloneRes.body.id}`);
    expect(cloneAfter.body.steps[0].titleAr).toBe('خطوة 1');
  });

  it('owner isolation on GET /api/cards/:id', async () => {
    const { agent: adminAgent } = await createAdmin();
    const { agent: agent1 } = await createAdviser();
    const { agent: agent2 } = await createAdviser();
    await publishCard(adminAgent, { code: 'ISO_TEST' });

    const list1 = await agent1.get('/api/cards');
    const card1 = list1.body[0];

    const res = await agent2.get(`/api/cards/${card1.id}`);
    expect(res.status).toBe(404);
  });

  it('published card distributed to adviser includes lookups, timeType, category, and free-text fields', async () => {
    const { agent: adminAgent } = await createAdmin();
    const { agent: adviserAgent } = await createAdviser();

    const cat = await adminAgent
      .post('/api/admin/tc-categories')
      .send({ nameAr: 'توجيه', code: 'ORIENT', nameEn: 'Orientation' });
    const aud = await adminAgent.post('/api/admin/audiences').send({ nameAr: 'التلاميذ' });
    const obj = await adminAgent.post('/api/admin/general-objectives').send({ contentAr: 'هدف عام' });
    const ht = await adminAgent
      .post('/api/admin/human-tools')
      .send({ firstName: 'علي', lastName: 'محمد' });
    const offCat = await adminAgent
      .post('/api/admin/official-text-categories')
      .send({ nameAr: 'مناشير' });
    const offText = await adminAgent.post('/api/admin/official-texts').send({
      number: '99/2024',
      titleAr: 'منشور',
      date: '2024-01-01',
      categoryId: offCat.body.id,
    });
    const diag = await adminAgent.post('/api/admin/diagnoses').send({
      categoryAr: 'عام',
      titleAr: 'تشخيص صعوبة',
      descriptionAr: 'وصف',
      supports: [],
      directions: [],
    });

    const createRes = await adminAgent.post('/api/admin/cards').send({
      code: 'CARD_LOOKUP_TEST',
      titleAr: 'بطاقة بجميع المعطيات',
      categoryId: cat.body.id,
      audience: 'ALL',
      timeType: 'ON_ORDER',
      materielToots: 'أدوات تجريبية',
      feedback: 'تغذية راجعة أولية',
      image: 'https://example.com/pic.png',
      steps: [
        { position: 1, titleAr: 'خطوة 1', kind: 'MANUAL', target: null, dependsOnPositions: [] },
      ],
      audienceIds: [aud.body.id],
      objectiveIds: [obj.body.id],
      humanToolIds: [ht.body.id],
      diagnosisIds: [diag.body.id],
      officialTextIds: [offText.body.id],
    });
    expect(createRes.status).toBe(201);
    const cardId = createRes.body.id;

    // Publish to ALL
    await adminAgent.post(`/api/admin/cards/${cardId}/publish`).send({
      target: { kind: 'ALL' },
      noteAr: 'نشر أولي',
    });

    const listRes = await adviserAgent.get('/api/cards');
    expect(listRes.status).toBe(200);
    const adviserCard = listRes.body.find((c: any) => c.titleAr === 'بطاقة بجميع المعطيات');
    expect(adviserCard).toBeDefined();

    const detailRes = await adviserAgent.get(`/api/cards/${adviserCard.id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.timeType).toBe('ON_ORDER');
    expect(detailRes.body.materielToots).toBe('أدوات تجريبية');
    expect(detailRes.body.feedback).toBe('تغذية راجعة أولية');
    expect(detailRes.body.image).toBe('https://example.com/pic.png');
    expect(detailRes.body.categoryLookup?.id).toBe(cat.body.id);
    expect(detailRes.body.audiences).toHaveLength(1);
    expect(detailRes.body.audiences[0].nameAr).toBe('التلاميذ');
    expect(detailRes.body.objectives).toHaveLength(1);
    expect(detailRes.body.humanTools).toHaveLength(1);
    expect(detailRes.body.diagnoses).toHaveLength(1);
    expect(detailRes.body.officialTexts).toHaveLength(1);

    // Test clone copies lookups and custom fields
    const cloneRes = await adviserAgent.post(`/api/cards/${adviserCard.id}/clone`);
    expect(cloneRes.status).toBe(201);
    expect(cloneRes.body.timeType).toBe('ON_ORDER');
    expect(cloneRes.body.materielToots).toBe('أدوات تجريبية');
    expect(cloneRes.body.categoryLookup?.id).toBe(cat.body.id);
    expect(cloneRes.body.audiences).toHaveLength(1);
    expect(cloneRes.body.objectives).toHaveLength(1);
    expect(cloneRes.body.humanTools).toHaveLength(1);
    expect(cloneRes.body.diagnoses).toHaveLength(1);
    expect(cloneRes.body.officialTexts).toHaveLength(1);

    // Admin adds second audience and publishes v2
    const aud2 = await adminAgent.post('/api/admin/audiences').send({ nameAr: 'المعلمون' });
    await adminAgent.put(`/api/admin/cards/${cardId}/audiences`).send({ ids: [aud.body.id, aud2.body.id] });
    await adminAgent.post(`/api/admin/cards/${cardId}/publish`).send({
      target: { kind: 'ALL' },
      noteAr: 'تحديث الجمهور',
    });

    // Reset adviser card to reference
    const resetRes = await adviserAgent.post(`/api/cards/${adviserCard.id}/reset-to-reference`);
    expect(resetRes.status).toBe(204);

    const afterReset = await adviserAgent.get(`/api/cards/${adviserCard.id}`);
    expect(afterReset.body.audiences).toHaveLength(2);
  });

  it('adviser creates OWN card with lookups and updates it', async () => {
    const { agent: adminAgent } = await createAdmin();
    const { agent: adviserAgent } = await createAdviser();

    const cat = await adminAgent
      .post('/api/admin/tc-categories')
      .send({ nameAr: 'توجيه', code: 'ORIENT', nameEn: 'Orientation' });
    const aud = await adminAgent.post('/api/admin/audiences').send({ nameAr: 'التلاميذ' });
    const obj = await adminAgent.post('/api/admin/general-objectives').send({ contentAr: 'هدف عام' });

    const ownRes = await adviserAgent.post('/api/cards').send({
      titleAr: 'بطاقتي الخاصة مع المعطيات',
      categoryId: cat.body.id,
      timeType: 'PERMANENT',
      materielToots: 'أدواتي',
      feedback: 'ملاحظاتي',
      steps: [
        { position: 1, titleAr: 'خطوة خاصة', kind: 'MANUAL', target: null, dependsOnPositions: [] },
      ],
      audienceIds: [aud.body.id],
      objectiveIds: [obj.body.id],
    });
    expect(ownRes.status).toBe(201);
    expect(ownRes.body.origin).toBe('OWN');
    expect(ownRes.body.timeType).toBe('PERMANENT');
    expect(ownRes.body.materielToots).toBe('أدواتي');
    expect(ownRes.body.audiences).toHaveLength(1);
    expect(ownRes.body.objectives).toHaveLength(1);

    // Adviser updates OWN card
    const updateRes = await adviserAgent.put(`/api/cards/${ownRes.body.id}`).send({
      titleAr: 'بطاقتي المحدثة',
      timeType: 'ON_ORDER',
      materielToots: 'أدوات محدثة',
      audienceIds: [],
      objectiveIds: [obj.body.id],
      steps: [
        { position: 1, titleAr: 'خطوة خاصة معدلة', kind: 'MANUAL', target: null, dependsOnPositions: [] },
      ],
    });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.titleAr).toBe('بطاقتي المحدثة');
    expect(updateRes.body.timeType).toBe('ON_ORDER');
    expect(updateRes.body.materielToots).toBe('أدوات محدثة');
    expect(updateRes.body.audiences).toHaveLength(0);
    expect(updateRes.body.objectives).toHaveLength(1);
  });

  it('full end-to-end lifecycle: publish with 5 lookups -> distribute -> adviser modify -> admin update/republish -> notify -> reset -> clone -> create OWN', async () => {
    const { agent: adminAgent } = await createAdmin();
    const { agent: adviserAgent } = await createAdviser();

    // 1. Admin creates lookups across all categories
    const cat = await adminAgent
      .post('/api/admin/tc-categories')
      .send({ nameAr: 'توجيه وبيداغوجيا', code: 'ORIENT_PED', nameEn: 'Orientation & Pedagogy' });
    const aud1 = await adminAgent.post('/api/admin/audiences').send({ nameAr: 'التلاميذ' });
    const obj1 = await adminAgent.post('/api/admin/general-objectives').send({ contentAr: 'هدف عام أولي' });
    const ht1 = await adminAgent
      .post('/api/admin/human-tools')
      .send({ firstName: 'فاطمة', lastName: 'الزهراء' });
    const offCat = await adminAgent
      .post('/api/admin/official-text-categories')
      .send({ nameAr: 'نصوص تشريعية' });
    const off1 = await adminAgent.post('/api/admin/official-texts').send({
      number: '100/2026',
      titleAr: 'قرار وزاري منظم',
      date: '2026-02-15',
      categoryId: offCat.body.id,
    });
    const diag1 = await adminAgent.post('/api/admin/diagnoses').send({
      categoryAr: 'صعوبات التعلم',
      titleAr: 'صعوبة الفهم القرائي',
      descriptionAr: 'وصف الصعوبة',
      supports: [],
      directions: [],
    });

    // 2. Admin creates reference card with all 5 lookups + custom fields
    const createRefRes = await adminAgent.post('/api/admin/cards').send({
      code: 'LIFECYCLE_CARD',
      titleAr: 'بطاقة دورة الحياة الشاملة',
      categoryId: cat.body.id,
      audience: 'ALL',
      timeType: 'PERMANENT',
      materielToots: 'عتاد إعلامي وورقي',
      feedback: 'تقييم شامل مستمر',
      image: 'https://example.com/card-banner.jpg',
      steps: [
        { position: 1, titleAr: 'التحضير الميداني', kind: 'MANUAL', target: null, dependsOnPositions: [] },
        { position: 2, titleAr: 'التنفيذ والمتابعة', kind: 'MANUAL', target: null, dependsOnPositions: [1] },
      ],
      audienceIds: [aud1.body.id],
      objectiveIds: [obj1.body.id],
      humanToolIds: [ht1.body.id],
      diagnosisIds: [diag1.body.id],
      officialTextIds: [off1.body.id],
    });
    expect(createRefRes.status).toBe(201);
    const refCardId = createRefRes.body.id;

    // 3. Admin publishes v1
    const pub1 = await adminAgent.post(`/api/admin/cards/${refCardId}/publish`).send({
      target: { kind: 'ALL' },
      noteAr: 'الإصدار الأول الكامل',
    });
    expect(pub1.status).toBe(200);

    const notifAfterPub1 = await adviserAgent.get('/api/notifications');
    expect(notifAfterPub1.status).toBe(200);
    expect(
      notifAfterPub1.body.some(
        (n: { kind: string; payload?: { referenceCardId?: number } }) =>
          n.kind === 'CARD_UPDATE_AVAILABLE' && n.payload?.referenceCardId === refCardId,
      ),
    ).toBe(true);

    // 4. Adviser receives distributed copy
    const adviserList = await adviserAgent.get('/api/cards');
    expect(adviserList.status).toBe(200);
    const adviserCardSummary = adviserList.body.find((c: any) => c.titleAr === 'بطاقة دورة الحياة الشاملة');
    expect(adviserCardSummary).toBeDefined();
    expect(adviserCardSummary.origin).toBe('REFERENCE');
    expect(adviserCardSummary.timeType).toBe('PERMANENT');

    const tcId = adviserCardSummary.id;
    let tcDetail = await adviserAgent.get(`/api/cards/${tcId}`);
    expect(tcDetail.status).toBe(200);
    expect(tcDetail.body.isModified).toBe(false);
    expect(tcDetail.body.updateAvailable).toBe(false);
    expect(tcDetail.body.timeType).toBe('PERMANENT');
    expect(tcDetail.body.materielToots).toBe('عتاد إعلامي وورقي');
    expect(tcDetail.body.feedback).toBe('تقييم شامل مستمر');
    expect(tcDetail.body.image).toBe('https://example.com/card-banner.jpg');
    expect(tcDetail.body.categoryLookup?.code).toBe('ORIENT_PED');
    expect(tcDetail.body.audiences).toHaveLength(1);
    expect(tcDetail.body.audiences[0].nameAr).toBe('التلاميذ');
    expect(tcDetail.body.objectives).toHaveLength(1);
    expect(tcDetail.body.humanTools).toHaveLength(1);
    expect(tcDetail.body.diagnoses).toHaveLength(1);
    expect(tcDetail.body.diagnoses[0].titleAr).toBe('صعوبة الفهم القرائي');
    expect(tcDetail.body.officialTexts).toHaveLength(1);

    // 5. Adviser modifies the card
    const aud2 = await adminAgent.post('/api/admin/audiences').send({ nameAr: 'المجتمع المدني' });
    const modRes = await adviserAgent.put(`/api/cards/${tcId}`).send({
      titleAr: 'بطاقة معدلة من طرف المستشار',
      timeType: 'ON_ORDER',
      materielToots: 'عتاد إضافي خاص',
      audienceIds: [aud1.body.id, aud2.body.id],
      steps: [
        { position: 1, titleAr: 'التحضير الميداني الخاص', kind: 'MANUAL', target: null, dependsOnPositions: [] },
      ],
    });
    expect(modRes.status).toBe(200);
    expect(modRes.body.isModified).toBe(true);
    expect(modRes.body.audiences).toHaveLength(2);

    // 6. Admin updates reference card and republishes (v2)
    const obj2 = await adminAgent.post('/api/admin/general-objectives').send({ contentAr: 'هدف عام ثانٍ' });
    await adminAgent.put(`/api/admin/cards/${refCardId}`).send({
      titleAr: 'بطاقة دورة الحياة الشاملة - إصدار 2',
      audience: 'ALL',
      timeType: 'PERMANENT',
      materielToots: 'عتاد إعلامي وورقي حديث',
      audienceIds: [aud1.body.id],
      objectiveIds: [obj1.body.id, obj2.body.id],
      humanToolIds: [ht1.body.id],
      diagnosisIds: [diag1.body.id],
      officialTextIds: [off1.body.id],
      steps: [
        { position: 1, titleAr: 'خطوة رئيسية محدثة', kind: 'MANUAL', target: null, dependsOnPositions: [] },
      ],
    });
    const pub2 = await adminAgent.post(`/api/admin/cards/${refCardId}/publish`).send({
      target: { kind: 'ALL' },
      noteAr: 'تحديث الأهداف والعتاد',
    });
    expect(pub2.status).toBe(200);
    expect(pub2.body.notified).toBe(1);

    // 7. Adviser checks card: updateAvailable is true, changelog has note
    tcDetail = await adviserAgent.get(`/api/cards/${tcId}`);
    expect(tcDetail.body.updateAvailable).toBe(true);
    expect(tcDetail.body.changelog.length).toBeGreaterThanOrEqual(1);
    expect(tcDetail.body.changelog.find((c: any) => c.version === 2)?.noteAr).toBe('تحديث الأهداف والعتاد');

    // 8. Adviser resets to reference
    const resetRes = await adviserAgent.post(`/api/cards/${tcId}/reset-to-reference`);
    expect(resetRes.status).toBe(204);

    tcDetail = await adviserAgent.get(`/api/cards/${tcId}`);
    expect(tcDetail.body.isModified).toBe(false);
    expect(tcDetail.body.updateAvailable).toBe(false);
    expect(tcDetail.body.titleAr).toBe('بطاقة دورة الحياة الشاملة - إصدار 2');
    expect(tcDetail.body.materielToots).toBe('عتاد إعلامي وورقي حديث');
    expect(tcDetail.body.objectives).toHaveLength(2);
    expect(tcDetail.body.audiences).toHaveLength(1);

    // 9. Adviser clones the card
    const cloneRes = await adviserAgent.post(`/api/cards/${tcId}/clone`);
    expect(cloneRes.status).toBe(201);
    expect(cloneRes.body.origin).toBe('CLONE');
    expect(cloneRes.body.objectives).toHaveLength(2);
    expect(cloneRes.body.audiences).toHaveLength(1);
    expect(cloneRes.body.diagnoses).toHaveLength(1);
    expect(cloneRes.body.humanTools).toHaveLength(1);
    expect(cloneRes.body.officialTexts).toHaveLength(1);

    // 10. Adviser creates an OWN card with lookups
    const ownRes = await adviserAgent.post('/api/cards').send({
      titleAr: 'بطاقة ابتكارية خاصة بالمؤسسة',
      categoryId: cat.body.id,
      timeType: 'ON_ORDER',
      materielToots: 'عتاد محلي',
      steps: [
        { position: 1, titleAr: 'خطوة فردية', kind: 'MANUAL', target: null, dependsOnPositions: [] },
      ],
      audienceIds: [aud2.body.id],
      diagnosisIds: [diag1.body.id],
    });
    expect(ownRes.status).toBe(201);
    expect(ownRes.body.origin).toBe('OWN');
    expect(ownRes.body.timeType).toBe('ON_ORDER');
    expect(ownRes.body.categoryLookup?.code).toBe('ORIENT_PED');
    expect(ownRes.body.audiences).toHaveLength(1);
    expect(ownRes.body.audiences[0].nameAr).toBe('المجتمع المدني');
    expect(ownRes.body.diagnoses).toHaveLength(1);
  });
});
