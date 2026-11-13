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
      defaultStartOffsetDays: 0,
      defaultDurationDays: 7,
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
});
