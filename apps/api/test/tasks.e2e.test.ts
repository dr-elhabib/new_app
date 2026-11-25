import path from 'node:path';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppEvents } from '../src/common/events.service';
import { schoolYears } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

const FIXTURES_DIR = path.resolve(__dirname, 'fixtures');

type Step = { titleAr: string; dependsOnPositions?: number[]; kind?: string; target?: string };

describe('Tasks (2.16)', () => {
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
    await createCurrentYear(t);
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

  /** An own card with these steps, built into the program; returns { cardId, taskId }. */
  async function taskWith(agent: Agent, steps: Step[]) {
    const card = await agent.post('/api/cards').send({
      titleAr: 'بطاقة',
      category: 'OTHER',
      steps: steps.map((s, i) => ({
        position: i + 1,
        titleAr: s.titleAr,
        kind: s.kind ?? 'MANUAL',
        target: s.target ?? null,
        dependsOnPositions: s.dependsOnPositions ?? [],
      })),
    });
    expect(card.status).toBe(201);
    await agent.post('/api/program/year/build');
    const item = (await agent.get('/api/program/year')).body.find(
      (i: { technicalCardId: number }) => i.technicalCardId === card.body.id,
    );
    return { cardId: card.body.id as number, taskId: item.id as number };
  }

  it('start freezes the steps', async () => {
    const agent = await adviser();
    const { cardId, taskId } = await taskWith(agent, [{ titleAr: 'أولى' }, { titleAr: 'ثانية' }]);

    const started = await agent.post(`/api/tasks/${taskId}/start`);
    expect(started.status).toBe(200);
    expect(started.body.status).toBe('IN_PROGRESS');
    expect((await agent.post(`/api/tasks/${taskId}/start`)).status).toBe(409);

    await agent.put(`/api/cards/${cardId}`).send({
      titleAr: 'بطاقة',
      steps: [{ position: 1, titleAr: 'تغيّرت', kind: 'MANUAL', target: null, dependsOnPositions: [] }],
    });
    const task = await agent.get(`/api/tasks/${taskId}`);
    expect(task.body.steps.map((s: { titleAr: string }) => s.titleAr)).toEqual(['أولى', 'ثانية']);
  });

  it('step with an unfinished dependency is blocked', async () => {
    const agent = await adviser();
    const { taskId } = await taskWith(agent, [
      { titleAr: 'أولى' },
      { titleAr: 'ثانية', dependsOnPositions: [1] },
    ]);
    await agent.post(`/api/tasks/${taskId}/start`);

    const blocked = await agent
      .post(`/api/tasks/${taskId}/steps/2/done`)
      .send({ doneOn: '2026-01-10' });
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('STEP_BLOCKED');

    expect(
      (await agent.post(`/api/tasks/${taskId}/steps/1/done`).send({ doneOn: '2026-01-10' })).status,
    ).toBe(200);
    const ok = await agent
      .post(`/api/tasks/${taskId}/steps/2/done`)
      .send({ doneOn: '2026-01-11', note: 'تم' });
    expect(ok.status).toBe(200);
    expect(ok.body.steps[1]).toMatchObject({ done: true, doneOn: '2026-01-11', note: 'تم' });

    const program = (await agent.get('/api/program/year')).body[0];
    expect(program.progress).toEqual({ done: 2, total: 2 });
  });

  it('a check step ticks itself and cannot be marked by hand', async () => {
    const agent = await adviser();
    const { taskId } = await taskWith(agent, [
      { titleAr: 'العلامات مكتملة', kind: 'CHECK', target: 'grades.complete?term=T1' },
    ]);
    await agent.post(`/api/tasks/${taskId}/start`);
    const task = await agent.get(`/api/tasks/${taskId}`);
    // No classes yet, so the check does not pass.
    expect(task.body.steps[0]).toMatchObject({ kind: 'CHECK', done: false });
    const manual = await agent
      .post(`/api/tasks/${taskId}/steps/1/done`)
      .send({ doneOn: '2026-01-10' });
    expect(manual.status).toBe(409);
  });

  it('done requires every step', async () => {
    const agent = await adviser();
    const events: unknown[] = [];
    t.app.get(AppEvents).on('task.done', (e) => events.push(e));
    const { taskId } = await taskWith(agent, [{ titleAr: 'أولى' }, { titleAr: 'ثانية' }]);
    await agent.post(`/api/tasks/${taskId}/start`);
    await agent.post(`/api/tasks/${taskId}/steps/1/done`).send({ doneOn: '2026-01-10' });

    const pending = await agent.post(`/api/tasks/${taskId}/done`).send({ doneOn: '2026-01-12' });
    expect(pending.status).toBe(409);
    expect(pending.body.code).toBe('STEPS_PENDING');

    await agent.post(`/api/tasks/${taskId}/steps/2/done`).send({ doneOn: '2026-01-11' });
    const done = await agent.post(`/api/tasks/${taskId}/done`).send({ doneOn: '2026-01-12' });
    expect(done.status).toBe(200);
    expect(done.body.status).toBe('DONE');
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ programItemId: taskId });
  });

  it('step-less task needs feedback', async () => {
    const agent = await adviser();
    const { taskId } = await taskWith(agent, []);
    await agent.post(`/api/tasks/${taskId}/start`);
    const noFeedback = await agent.post(`/api/tasks/${taskId}/done`).send({ doneOn: '2026-01-12' });
    expect(noFeedback.status).toBe(400);
    expect(noFeedback.body.field).toBe('feedback');
    const ok = await agent
      .post(`/api/tasks/${taskId}/done`)
      .send({ doneOn: '2026-01-12', feedback: 'نُفّذ النشاط' });
    expect(ok.status).toBe(200);
    expect(ok.body.feedback).toBe('نُفّذ النشاط');
  });

  it('reopen returns to IN_PROGRESS; undo un-marks a step', async () => {
    const agent = await adviser();
    const { taskId } = await taskWith(agent, [{ titleAr: 'أولى' }]);
    await agent.post(`/api/tasks/${taskId}/start`);
    await agent.post(`/api/tasks/${taskId}/steps/1/done`).send({ doneOn: '2026-01-10' });
    await agent.post(`/api/tasks/${taskId}/done`).send({ doneOn: '2026-01-12' });

    const reopened = await agent.post(`/api/tasks/${taskId}/reopen`);
    expect(reopened.status).toBe(200);
    expect(reopened.body).toMatchObject({ status: 'IN_PROGRESS', doneAt: null });

    const undone = await agent.post(`/api/tasks/${taskId}/steps/1/undo`);
    expect(undone.status).toBe(200);
    expect(undone.body.steps[0]).toMatchObject({ done: false, doneOn: null });
  });

  it('attachment of another adviser → 404', async () => {
    const a = await adviser();
    const b = await adviser();
    const upload = await b
      .post('/api/files?kind=ATTACHMENT')
      .attach('file', path.join(FIXTURES_DIR, 'tiny.pdf'));
    expect(upload.status).toBe(201);

    const { taskId } = await taskWith(a, [{ titleAr: 'أولى' }]);
    await a.post(`/api/tasks/${taskId}/start`);
    const res = await a
      .post(`/api/tasks/${taskId}/steps/1/done`)
      .send({ doneOn: '2026-01-10', attachmentFileId: upload.body.id });
    expect(res.status).toBe(404);

    const own = await a
      .post('/api/files?kind=ATTACHMENT')
      .attach('file', path.join(FIXTURES_DIR, 'tiny.pdf'));
    const ok = await a
      .post(`/api/tasks/${taskId}/steps/1/done`)
      .send({ doneOn: '2026-01-10', attachmentFileId: own.body.id });
    expect(ok.status).toBe(200);
    expect(ok.body.steps[0].attachmentFileId).toBe(own.body.id);

    // Someone else's task is 404 too.
    expect((await b.get(`/api/tasks/${taskId}`)).status).toBe(404);
  });

  it('refuses to finish a permanent task before the school year ends', async () => {
    await t.db.update(schoolYears).set({ endsOn: '2099-06-30' });
    const agent = await adviser();
    const card = await agent.post('/api/cards').send({
      titleAr: 'بطاقة دائمة',
      category: 'OTHER',
      timeType: 'PERMANENT',
      isPermanent: true,
      steps: [{ position: 1, titleAr: 'خطوة', kind: 'MANUAL', target: null, dependsOnPositions: [] }],
    });
    expect(card.status).toBe(201);
    await agent.post('/api/program/year/build').send({ cardIds: [card.body.id] });
    const item = (await agent.get('/api/program/year')).body.find(
      (i: { technicalCardId: number }) => i.technicalCardId === card.body.id,
    );
    await agent.post(`/api/tasks/${item.id}/start`);
    await agent.post(`/api/tasks/${item.id}/steps/1/done`).send({ doneOn: '2026-01-10' });

    const res = await agent.post(`/api/tasks/${item.id}/done`).send({ doneOn: '2026-01-10' });
    expect(res.status).toBe(409);
  });
});
