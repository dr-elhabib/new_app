import path from 'node:path';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppEvents } from '../src/common/events.service';
import { StepCheckRegistry } from '../src/common/step-check-registry';
import { schoolYears } from '../src/db/schema/index';
import { LockService } from '../src/grades/lock.service';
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

  it('CHECK blocked by dependsOnPositions does not auto-tick until prerequisite finishes, then cascades', async () => {
    const spy = vi.spyOn(t.app.get(LockService), 'getCompleteness').mockResolvedValue({
      locked: false,
      classes: [{ classId: 1, classCode: '1AS1', subjectsComplete: 1, subjectsTotal: 1, percent: 100, missingSubjects: [] }],
    });
    try {
      const agent = await adviser();
      const { taskId } = await taskWith(agent, [
        { titleAr: 'خطوة يدوية' },
        { titleAr: 'اكتمال العلامات', kind: 'CHECK', target: 'grades.complete?term=T1', dependsOnPositions: [1] },
      ]);
      const started = await agent.post(`/api/tasks/${taskId}/start`);
      expect(started.status).toBe(200);
      // Step 2 condition is already true, but step 1 is not done yet -> must stay undone & blocked.
      expect(started.body.steps[1]).toMatchObject({
        position: 2,
        done: false,
        blocked: true,
        completionMode: 'MANUAL',
        autoSourceRef: null,
        suggestedDone: false,
      });

      // Completing step 1 cascades to step 2 immediately.
      const afterStep1 = await agent
        .post(`/api/tasks/${taskId}/steps/1/done`)
        .send({ doneOn: '2026-01-10' });
      expect(afterStep1.status).toBe(200);
      expect(afterStep1.body.steps[1]).toMatchObject({
        position: 2,
        done: true,
        blocked: false,
        completionMode: 'AUTO',
        autoSourceRef: 'grades.complete:T1',
        suggestedDone: false,
      });
    } finally {
      spy.mockRestore();
    }
  });

  it('start() evaluates already-satisfied CHECK and OPEN_ANALYSIS conditions immediately upon freezing steps', async () => {
    const spy = vi.spyOn(t.app.get(LockService), 'getCompleteness').mockResolvedValue({
      locked: false,
      classes: [{ classId: 1, classCode: '1AS1', subjectsComplete: 1, subjectsTotal: 1, percent: 100, missingSubjects: [] }],
    });
    const registry = t.app.get(StepCheckRegistry);
    registry.registerKind('OPEN_ANALYSIS', async () => true);
    try {
      const agent = await adviser();
      const { taskId } = await taskWith(agent, [
        { titleAr: 'اكتمال العلامات', kind: 'CHECK', target: 'grades.complete?term=T1' },
        { titleAr: 'تحليل الفصل', kind: 'OPEN_ANALYSIS', target: 'TERM_ANALYSIS?term=T1', dependsOnPositions: [1] },
      ]);
      const started = await agent.post(`/api/tasks/${taskId}/start`);
      expect(started.status).toBe(200);
      expect(started.body.steps[0]).toMatchObject({
        done: true,
        completionMode: 'AUTO',
        autoSourceRef: 'grades.complete:T1',
      });
      expect(started.body.steps[1]).toMatchObject({
        done: true,
        completionMode: 'AUTO',
        autoSourceRef: 'TERM_ANALYSIS:T1',
      });
    } finally {
      spy.mockRestore();
      registry.registerKind('OPEN_ANALYSIS', async () => false);
    }
  });

  it('POST /tasks/:id/steps/:position/track-download marks DOWNLOAD step AUTO, is idempotent, checks dependencies and ownership', async () => {
    const a = await adviser();
    const b = await adviser();
    const { taskId } = await taskWith(a, [
      { titleAr: 'تحضير' },
      { titleAr: 'تحميل الاستمارة', kind: 'DOWNLOAD', target: 'form.pdf', dependsOnPositions: [1] },
    ]);
    await a.post(`/api/tasks/${taskId}/start`);

    // Blocked by prerequisite step 1
    const blocked = await a.post(`/api/tasks/${taskId}/steps/2/track-download`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('STEP_BLOCKED');

    // Complete prerequisite step 1
    await a.post(`/api/tasks/${taskId}/steps/1/done`).send({ doneOn: '2026-01-10' });

    // Track download marks step 2 AUTO
    const tracked = await a.post(`/api/tasks/${taskId}/steps/2/track-download`);
    expect(tracked.status).toBe(200);
    expect(tracked.body.steps[1]).toMatchObject({
      position: 2,
      done: true,
      completionMode: 'AUTO',
      autoSourceRef: 'form.pdf',
      suggestedDone: false,
    });

    // Idempotent on repeat calls
    const repeat = await a.post(`/api/tasks/${taskId}/steps/2/track-download`);
    expect(repeat.status).toBe(200);
    expect(repeat.body.steps[1]).toMatchObject({
      position: 2,
      done: true,
      doneOn: tracked.body.steps[1].doneOn,
      completionMode: 'AUTO',
      autoSourceRef: 'form.pdf',
    });

    // Undo resets completionMode, autoSourceRef, suggestedDone
    const undone = await a.post(`/api/tasks/${taskId}/steps/2/undo`);
    expect(undone.status).toBe(200);
    expect(undone.body.steps[1]).toMatchObject({
      position: 2,
      done: false,
      doneOn: null,
      completionMode: 'MANUAL',
      autoSourceRef: null,
      suggestedDone: false,
    });

    // Another adviser's task -> 404
    const other = await b.post(`/api/tasks/${taskId}/steps/2/track-download`);
    expect(other.status).toBe(404);
  });
});
