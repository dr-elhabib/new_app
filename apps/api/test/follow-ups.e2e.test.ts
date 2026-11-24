import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FollowUpsJob } from '../src/casework/follow-ups.job';
import { classes, followUps, grades, notifications, students } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';
import { eq } from 'drizzle-orm';
import { LEVEL_ID } from './support/db';

describe('Follow-ups (2.24)', () => {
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

  async function student(adviserId: number) {
    const [s] = await t.db
      .insert(students)
      .values({
        adviserId,
        fullName: 'سارة بن علي',
        normalizedName: 'ساره بن علي',
        birthDate: '2009-03-01',
        sex: 'F',
        status: 'ACTIVE',
      })
      .returning();
    return s!.id;
  }

  async function doneInterview(agent: Agent, studentId: number, followUpId: number, at: string) {
    const created = await agent.post(`/api/follow-ups/${followUpId}/interviews`).send({});
    expect(created.status).toBe(201);
    expect(created.body.studentId).toBe(studentId);
    const conducted = await agent.post(`/api/interviews/${created.body.id}/conduct`).send({
      conductedAt: at,
      outcome: 'CONTINUE',
      notes: 'ملاحظات عادية',
      confidentialNotes: 'سرّي جدًا',
    });
    expect(conducted.status).toBe(200);
    return created.body.id as number;
  }

  it('open, link two interviews, timeline lists them newest first with term averages', async () => {
    const { agent, id } = await adviser();
    const studentId = await student(id);
    const [cls] = await t.db
      .insert(classes)
      .values({ adviserId: id, schoolYearId: yearId, code: '1AS1', levelId: LEVEL_ID['1AS']! })
      .returning();
    await t.db.insert(grades).values([
      { adviserId: id, schoolYearId: yearId, term: 'T1', studentId, classId: cls!.id, subjectCode: 'MATH', mark: '9.5' },
      { adviserId: id, schoolYearId: yearId, term: 'T1', studentId, classId: cls!.id, subjectCode: 'AR', mark: '12' },
      { adviserId: id, schoolYearId: yearId, term: 'T1', studentId, classId: cls!.id, subjectCode: 'PHY', mark: null, isAbsent: true },
    ]);

    const open = await agent.post('/api/follow-ups').send({ studentId, titleAr: 'تراجع في الرياضيات' });
    expect(open.status).toBe(201);
    const fid = open.body.id;
    // Opened before the interviews, so each done interview moves the activity date forward.
    await t.db
      .update(followUps)
      .set({ openedOn: '2025-10-01', lastActivityOn: '2025-10-01' })
      .where(eq(followUps.id, fid));
    const first = await doneInterview(agent, studentId, fid, '2025-11-02T09:00:00.000Z');
    const second = await doneInterview(agent, studentId, fid, '2025-12-07T09:00:00.000Z');

    const tl = await agent.get(`/api/follow-ups/${fid}/timeline`);
    expect(tl.status).toBe(200);
    const interviewsInOrder = tl.body.filter((e: { kind: string }) => e.kind === 'INTERVIEW');
    expect(interviewsInOrder.map((e: { interviewId: number }) => e.interviewId)).toEqual([second, first]);
    expect(tl.body).toContainEqual(expect.objectContaining({ kind: 'TERM_AVERAGE', term: 'T1', average: 10.75 }));
    expect(tl.body).toContainEqual(expect.objectContaining({ kind: 'OPENED' }));

    const list = await agent.get('/api/follow-ups');
    expect(list.body[0]).toMatchObject({ id: fid, studentName: 'سارة بن علي', status: 'OPEN', lastActivityOn: '2025-12-07' });
  });

  it('timeline never contains confidential notes', async () => {
    const { agent, id } = await adviser();
    const studentId = await student(id);
    const open = await agent.post('/api/follow-ups').send({ studentId, titleAr: 'متابعة' });
    await doneInterview(agent, studentId, open.body.id, '2025-11-02T09:00:00.000Z');
    const tl = await agent.get(`/api/follow-ups/${open.body.id}/timeline`);
    expect(JSON.stringify(tl.body)).not.toContain('سرّي');
    expect(JSON.stringify(tl.body)).not.toContain('confidential');
  });

  it('inactive after 30 days, not after 29; notified once', async () => {
    const { agent, id } = await adviser();
    const studentId = await student(id);
    const open = await agent.post('/api/follow-ups').send({ studentId, titleAr: 'متابعة' });
    await t.db.update(followUps).set({ lastActivityOn: '2026-01-01' }).where(eq(followUps.id, open.body.id));

    const job = t.app.get(FollowUpsJob);
    expect(await job.runOnce('2026-01-30')).toBe(0); // 29 days
    expect(await job.runOnce('2026-01-31')).toBe(1); // 30 days
    expect(await job.runOnce('2026-02-05')).toBe(0); // already notified
    const notes = await t.db.select().from(notifications).where(eq(notifications.userId, id));
    expect(notes.filter((n) => n.kind === 'FOLLOW_UP_INACTIVE')).toHaveLength(1);
  });

  it('close requires a summary', async () => {
    const { agent, id } = await adviser();
    const studentId = await student(id);
    const open = await agent.post('/api/follow-ups').send({ studentId, titleAr: 'متابعة' });
    const short = await agent.post(`/api/follow-ups/${open.body.id}/close`).send({ status: 'RESOLVED', closeSummary: 'قصير' });
    expect(short.status).toBe(400);
    expect(short.body.field).toBe('closeSummary');
    const ok = await agent
      .post(`/api/follow-ups/${open.body.id}/close`)
      .send({ status: 'RESOLVED', closeSummary: 'تحسّن واضح في النتائج والسلوك' });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ status: 'RESOLVED' });
    const tl = await agent.get(`/api/follow-ups/${open.body.id}/timeline`);
    expect(tl.body[0]).toMatchObject({ kind: 'CLOSED', summary: 'تحسّن واضح في النتائج والسلوك' });
  });

  it('owner isolation on the timeline', async () => {
    const a = await adviser();
    const b = await adviser();
    const studentId = await student(a.id);
    const open = await a.agent.post('/api/follow-ups').send({ studentId, titleAr: 'متابعة' });
    expect((await b.agent.get(`/api/follow-ups/${open.body.id}/timeline`)).status).toBe(404);
    expect((await b.agent.post('/api/follow-ups').send({ studentId, titleAr: 'x' })).status).toBe(404);
  });

  it('GET /:id returns the owner’s follow-up as a row', async () => {
    const { agent, id } = await adviser();
    const studentId = await student(id);
    const open = await agent.post('/api/follow-ups').send({ studentId, titleAr: 'متابعة فردية' });
    expect(open.status).toBe(201);

    const res = await agent.get(`/api/follow-ups/${open.body.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: open.body.id,
      studentId,
      titleAr: 'متابعة فردية',
      status: 'OPEN',
    });
  });

  it('owner isolation on GET /:id (adviser B → 404, unknown id → 404)', async () => {
    const a = await adviser();
    const b = await adviser();
    const studentId = await student(a.id);
    const open = await a.agent.post('/api/follow-ups').send({ studentId, titleAr: 'متابعة' });
    const asB = await b.agent.get(`/api/follow-ups/${open.body.id}`);
    expect(asB.status).toBe(404);
    expect(asB.body.code).toBe('NOT_FOUND');
    expect((await a.agent.get('/api/follow-ups/999999')).status).toBe(404);
  });

  describe('Group follow-ups', () => {
    it('create a group follow-up and link group interviews', async () => {
      const { agent, id } = await adviser();
      const s1 = await student(id);
      const s2 = await student(id);
      const group = await agent.post('/api/groups').send({
        source: 'LIST',
        nameAr: 'فوج اختبار',
        studentIds: [s1, s2],
      });
      const fu = await agent.post('/api/follow-ups').send({
        kind: 'GROUP',
        groupId: group.body.id,
        titleAr: 'متابعة جماعية',
      });
      expect(fu.status).toBe(201);
      expect(fu.body.groupId).toBe(group.body.id);

      const interview = await agent.post(`/api/follow-ups/${fu.body.id}/interviews`);
      expect(interview.status).toBe(201);
      expect(interview.body.kind).toBe('GROUP');
      expect(interview.body.groupId).toBe(group.body.id);
      expect(interview.body.followUpId).toBe(fu.body.id);
    });

    it('group follow-up timeline includes group interviews', async () => {
      const { agent, id } = await adviser();
      const s1 = await student(id);
      const s2 = await student(id);
      const group = await agent.post('/api/groups').send({
        source: 'LIST',
        nameAr: 'فوج اختبار',
        studentIds: [s1, s2],
      });
      const fu = await agent.post('/api/follow-ups').send({
        kind: 'GROUP',
        groupId: group.body.id,
        titleAr: 'متابعة جماعية',
      });
      const fuId = fu.body.id;
      const int1 = await agent.post(`/api/follow-ups/${fuId}/interviews`).send({});
      await agent.post(`/api/interviews/${int1.body.id}/conduct`).send({
        conductedAt: '2025-11-02T09:00:00.000Z',
        outcome: 'CONTINUE',
      });
      const int2 = await agent.post(`/api/follow-ups/${fuId}/interviews`).send({});
      await agent.post(`/api/interviews/${int2.body.id}/conduct`).send({
        conductedAt: '2025-12-07T09:00:00.000Z',
        outcome: 'CONTINUE',
      });
      const tl = await agent.get(`/api/follow-ups/${fuId}/timeline`);
      expect(tl.body.filter((e: { kind: string }) => e.kind === 'INTERVIEW')).toHaveLength(2);
    });

    it('rejects follow-up with neither studentId nor groupId', async () => {
      const { agent } = await adviser();
      const res = await agent.post('/api/follow-ups').send({ titleAr: 'بدون هدف' });
      expect(res.status).toBe(400);
    });

    it('rejects follow-up with both studentId and groupId', async () => {
      const { agent, id } = await adviser();
      const s = await student(id);
      const group = await agent.post('/api/groups').send({
        source: 'LIST',
        nameAr: 'فوج',
        studentIds: [s],
      });
      const res = await agent.post('/api/follow-ups').send({
        kind: 'INDIVIDUAL',
        studentId: s,
        groupId: group.body.id,
        titleAr: 'متابعة هجينة',
      });
      expect(res.status).toBe(400);
    });
  });
});
