import { eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppEvents } from '../src/common/events.service';
import { schoolYears, students, terms } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('Activity journal (2.18)', () => {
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

  async function adviser(): Promise<{ agent: Agent; id: number }> {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
      schoolType: 'SECONDARY',
    });
    return { agent: await loginAgent(t, user.email, password), id: user.id };
  }

  const manual = (agent: Agent, over: Record<string, unknown> = {}) =>
    agent.post('/api/journal').send({
      date: '2026-01-12',
      activityType: 'MEETING',
      titleAr: 'لقاء مع الأولياء',
      beneficiaries: 12,
      durationMinutes: 90,
      ...over,
    });

  /** A step-less task finished on `doneOn`; returns the program item id. */
  async function finishedTask(agent: Agent, doneOn = '2026-01-14') {
    const item = await agent
      .post('/api/program/year/items')
      .send({ titleAr: 'حصة إعلامية', plannedStart: '2026-01-11', plannedEnd: '2026-01-15' });
    await agent.post(`/api/tasks/${item.body.id}/start`);
    const done = await agent.post(`/api/tasks/${item.body.id}/done`).send({ doneOn, feedback: 'تم' });
    expect(done.status).toBe(200);
    return item.body.id as number;
  }

  it('manual entry saved', async () => {
    const { agent } = await adviser();
    const res = await manual(agent);
    expect(res.status).toBe(201);
    const list = await agent.get('/api/journal?from=2026-01-01&to=2026-01-31');
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ titleAr: 'لقاء مع الأولياء', sourceKind: null, beneficiaries: 12 });
  });

  it('task done creates one entry, replayed event does not duplicate', async () => {
    const { agent, id } = await adviser();
    const itemId = await finishedTask(agent);
    await t.app.get(AppEvents).emitAsync('task.done', { programItemId: itemId, adviserId: id, schoolYearId: yearId });

    const list = (await agent.get('/api/journal')).body;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ activityType: 'TASK', sourceKind: 'TASK', sourceId: itemId, date: '2026-01-14' });

    // Auto entries: only notes, duration and audience may change.
    const patched = await agent.patch(`/api/journal/${list[0].id}`).send({ durationMinutes: 45, titleAr: 'تغيير' });
    expect(patched.status).toBe(400);
    const ok = await agent.patch(`/api/journal/${list[0].id}`).send({ durationMinutes: 45 });
    expect(ok.body.durationMinutes).toBe(45);
    expect((await agent.delete(`/api/journal/${list[0].id}`)).status).toBe(409);
  });

  it('reopen removes the auto entry', async () => {
    const { agent } = await adviser();
    const itemId = await finishedTask(agent);
    await agent.post(`/api/tasks/${itemId}/reopen`);
    expect((await agent.get('/api/journal')).body).toEqual([]);
  });

  it('group interview counts present attendees', async () => {
    const { agent, id } = await adviser();
    const ids: number[] = [];
    for (const n of ['أ', 'ب', 'ج']) {
      const [s] = await t.db
        .insert(students)
        .values({ adviserId: id, fullName: n, normalizedName: n, birthDate: '2009-01-01', sex: 'M', status: 'ACTIVE' })
        .returning();
      ids.push(s!.id);
    }
    const group = await agent.post('/api/groups').send({ nameAr: 'فوج', source: 'LIST', studentIds: ids });
    const session = await agent.post(`/api/groups/${group.body.id}/sessions`).send({});
    await agent.post(`/api/interviews/${session.body.id}/conduct`).send({
      conductedAt: '2026-01-13T09:00:00.000Z',
      outcome: 'CONTINUE',
      attendance: [
        { studentId: ids[0], present: true },
        { studentId: ids[1], present: true },
        { studentId: ids[2], present: false },
      ],
    });
    const list = (await agent.get('/api/journal')).body;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ activityType: 'GROUP_SESSION', beneficiaries: 2, date: '2026-01-13' });
  });

  it('annual summary aggregates beneficiaries and hours by type', async () => {
    const { agent } = await adviser();
    const [year] = await t.db.select().from(schoolYears).where(eq(schoolYears.id, yearId));
    const inYear = year!.startsOn;
    await manual(agent, { date: inYear, beneficiaries: 10, durationMinutes: 60 });
    await manual(agent, { date: inYear, beneficiaries: 5, durationMinutes: 30 });
    await manual(agent, { date: inYear, activityType: 'INFORMATION_SESSION', beneficiaries: 30, durationMinutes: 50 });
    await manual(agent, { date: '2000-01-01', beneficiaries: 99, durationMinutes: 99 }); // outside the year

    const res = await agent.get('/api/journal/reports/annual');
    expect(res.status).toBe(200);
    expect(res.body.rows).toEqual(
      expect.arrayContaining([
        { activityType: 'MEETING', count: 2, beneficiaries: 15, minutes: 90 },
        { activityType: 'INFORMATION_SESSION', count: 1, beneficiaries: 30, minutes: 50 },
      ]),
    );
    expect(res.body.rows).toHaveLength(2);
    expect(res.body.period).toMatchObject({ from: year!.startsOn, to: year!.endsOn });
  });

  it('term report uses term dates', async () => {
    const { agent } = await adviser();
    await t.db.insert(terms).values({ schoolYearId: yearId, term: 'T2', startsOn: '2026-01-04', endsOn: '2026-03-19' });
    await manual(agent, { date: '2026-01-04' });
    await manual(agent, { date: '2026-03-19' });
    await manual(agent, { date: '2026-03-22' }); // after the term
    const res = await agent.get('/api/journal/reports/term?period=T2');
    expect(res.body.period).toMatchObject({ from: '2026-01-04', to: '2026-03-19' });
    expect(res.body.rows).toEqual([{ activityType: 'MEETING', count: 2, beneficiaries: 24, minutes: 180 }]);

    const monthly = await agent.get('/api/journal/reports/monthly?period=2026-03');
    expect(monthly.body.rows[0].count).toBe(2);
    expect(monthly.body.entries).toHaveLength(2);
  });

  it('owner isolation', async () => {
    const a = await adviser();
    const b = await adviser();
    const entry = await manual(a.agent);
    expect((await b.agent.patch(`/api/journal/${entry.body.id}`).send({ notes: 'x' })).status).toBe(404);
    expect((await b.agent.delete(`/api/journal/${entry.body.id}`)).status).toBe(404);
    expect((await b.agent.get('/api/journal')).body).toEqual([]);
  });
});
