import { defaultItemDates } from '@oriachad/shared';
import { eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { holidays, schoolYears } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('Year program (2.15)', () => {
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
    yearId = (await createCurrentYear(t)).currentId;
  });

  async function adviser(): Promise<Agent> {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
      schoolType: 'SECONDARY',
    });
    return loginAgent(t, user.email, password);
  }

  async function admin(): Promise<Agent> {
    const { user, password } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    return loginAgent(t, user.email, password);
  }

  async function ownCard(agent: Agent, titleAr: string, dates?: { s: string; e: string }) {
    const res = await agent.post('/api/cards').send({
      titleAr,
      category: 'OTHER',
      plannedStart: dates?.s ?? null,
      plannedEnd: dates?.e ?? null,
      steps: [{ position: 1, titleAr: 'خطوة', kind: 'MANUAL', target: null, dependsOnPositions: [] }],
    });
    expect(res.status).toBe(201);
    return res.body.id as number;
  }

  it('build creates one item per card and is idempotent', async () => {
    const agent = await adviser();
    await ownCard(agent, 'أ');
    await ownCard(agent, 'ب');

    const first = await agent.post('/api/program/year/build');
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ created: 2, skipped: 0 });

    const again = await agent.post('/api/program/year/build');
    expect(again.body).toEqual({ created: 0, skipped: 2 });

    const list = await agent.get('/api/program/year');
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(2);
    expect(list.body[0].progress).toEqual({ done: 0, total: 1 });
  });

  it('default dates skip holidays and weekends; card dates win when set', async () => {
    const [year] = await t.db.select().from(schoolYears).where(eq(schoolYears.id, yearId));
    const start = year!.startsOn;
    const yHolidays = [{ startsOn: start, endsOn: start }];
    await t.db.insert(holidays).values({ schoolYearId: yearId, label: 'عطلة', ...yHolidays[0]! });

    const agent = await adviser();
    const plain = await ownCard(agent, 'بلا تواريخ');
    const dated = await ownCard(agent, 'بتواريخ', { s: '2026-01-11', e: '2026-01-15' });
    await agent.post('/api/program/year/build');

    const items = (await agent.get('/api/program/year')).body as Array<{
      technicalCardId: number;
      plannedStart: string;
      plannedEnd: string;
    }>;
    const byCard = new Map(items.map((i) => [i.technicalCardId, i]));
    // Own cards use the plan defaults: offset 0, 7 school days.
    expect(byCard.get(plain)).toMatchObject(defaultItemDates(start, 0, 7, yHolidays));
    expect(byCard.get(plain)!.plannedStart).not.toBe(start);
    expect(byCard.get(dated)).toMatchObject({ plannedStart: '2026-01-11', plannedEnd: '2026-01-15' });
  });

  it('an open item past its end is overdue; a cancelled one is not', async () => {
    const agent = await adviser();
    const res = await agent
      .post('/api/program/year/items')
      .send({ titleAr: 'نشاط', plannedStart: '2020-01-05', plannedEnd: '2020-01-06' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ technicalCardId: null, status: 'PLANNED', overdue: true });

    const cancelled = await agent
      .patch(`/api/program/year/items/${res.body.id}`)
      .send({ status: 'CANCELLED', statusReason: 'ألغي الاجتماع' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body).toMatchObject({ status: 'CANCELLED', overdue: false });
  });

  it('cancel without reason → 400 VALIDATION field statusReason', async () => {
    const agent = await adviser();
    const item = await agent
      .post('/api/program/year/items')
      .send({ titleAr: 'نشاط', plannedStart: '2026-01-05', plannedEnd: '2026-01-06' });
    const res = await agent
      .patch(`/api/program/year/items/${item.body.id}`)
      .send({ status: 'CANCELLED' });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ code: 'VALIDATION', field: 'statusReason' });

    const done = await agent.patch(`/api/program/year/items/${item.body.id}`).send({ status: 'DONE' });
    expect(done.status).toBe(400);
  });

  it('reset-to-reference refused when a task is IN_PROGRESS', async () => {
    const adminAgent = await admin();
    const agent = await adviser();
    const created = await adminAgent.post('/api/admin/cards').send({
      code: 'PROG_RESET',
      titleAr: 'مرجعية',
      category: 'ORIENTATION',
      audience: 'ALL',
      steps: [{ position: 1, titleAr: 'خطوة', kind: 'MANUAL', target: null, dependsOnPositions: [] }],
    });
    await adminAgent
      .post(`/api/admin/cards/${created.body.id}/publish`)
      .send({ target: { kind: 'ALL' }, noteAr: 'نشر' });
    const card = (await agent.get('/api/cards')).body[0];

    await agent.post('/api/program/year/build');
    const item = (await agent.get('/api/program/year')).body[0];
    expect((await agent.post(`/api/cards/${card.id}/reset-to-reference`)).status).toBe(204);

    await agent.patch(`/api/program/year/items/${item.id}`).send({ status: 'IN_PROGRESS' });
    const refused = await agent.post(`/api/cards/${card.id}/reset-to-reference`);
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('CARD_TASK_STARTED');
  });

  it("owner isolation: another adviser's item → 404", async () => {
    const a = await adviser();
    const b = await adviser();
    const item = await a
      .post('/api/program/year/items')
      .send({ titleAr: 'نشاط', plannedStart: '2026-01-05', plannedEnd: '2026-01-06' });
    const res = await b
      .patch(`/api/program/year/items/${item.body.id}`)
      .send({ status: 'PAUSED' });
    expect(res.status).toBe(404);
    expect((await b.get('/api/program/year')).body).toEqual([]);
  });

  it('build with cardIds only adds selected owned cards', async () => {
    const a = await adviser();
    const b = await adviser();
    const cardA1 = await ownCard(a, 'مختارة 1');
    await ownCard(a, 'غير مختارة');
    const foreignCard = await ownCard(b, 'بطاقة مستشار آخر');

    const res = await a.post('/api/program/year/build').send({ cardIds: [cardA1, foreignCard] });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ created: 1, skipped: 0 });

    const list = await a.get('/api/program/year');
    expect(list.body).toHaveLength(1);
    expect(list.body[0].technicalCardId).toBe(cardA1);

    // Unassign via removeCardIds and DELETE /items/:id
    const cardA2 = await ownCard(a, 'مختارة 2');
    await a.post('/api/program/year/build').send({ cardIds: [cardA2] });
    const removed = await a
      .post('/api/program/year/build')
      .send({ cardIds: [], removeCardIds: [cardA1] });
    expect(removed.status).toBe(200);
    expect(removed.body).toEqual({ created: 0, skipped: 0, removed: 1 });

    const remaining = (await a.get('/api/program/year')).body;
    expect(remaining).toHaveLength(1);
    expect(remaining[0].technicalCardId).toBe(cardA2);

    // Deleting a DONE item is refused with 409; IN_PROGRESS/PLANNED succeeds with 204
    await a.patch(`/api/program/year/items/${remaining[0].id}`).send({ status: 'IN_PROGRESS' });
    expect((await b.delete(`/api/program/year/items/${remaining[0].id}`)).status).toBe(404);
    expect((await a.delete(`/api/program/year/items/${remaining[0].id}`)).status).toBe(204);

    const cardA3 = await ownCard(a, 'مكتملة');
    await a.post('/api/program/year/build').send({ cardIds: [cardA3] });
    const doneItem = (await a.get('/api/program/year')).body[0];
    await a.post(`/api/tasks/${doneItem.id}/start`);
    await a.post(`/api/tasks/${doneItem.id}/steps/1/done`).send({ doneOn: '2026-01-10' });
    await a.post(`/api/tasks/${doneItem.id}/done`).send({ doneOn: '2026-01-10' });
    expect((await a.delete(`/api/program/year/items/${doneItem.id}`)).status).toBe(409);
  });
});
