import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { todayInAlgiers } from '@oriachad/shared';
import { followUps, interviews, students } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('Interviews (2.22)', () => {
  let t: TestApp;
  let establishmentId: number;
  let currentId: number;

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
    currentId = years.currentId;
  });

  it('numbers are sequential per adviser and year (two advisers each get 1)', async () => {
    const { user: u1, password: p1 } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const { user: u2, password: p2 } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent1 = await loginAgent(t, u1.email, p1);
    const agent2 = await loginAgent(t, u2.email, p2);

    const res1 = await agent1.post('/api/interviews').send({
      kind: 'INDIVIDUAL',
    });
    expect(res1.status).toBe(201);
    expect(res1.body.number).toBe(1);

    const res2 = await agent2.post('/api/interviews').send({
      kind: 'INDIVIDUAL',
    });
    expect(res2.status).toBe(201);
    expect(res2.body.number).toBe(1);

    const res1b = await agent1.post('/api/interviews').send({
      kind: 'INDIVIDUAL',
    });
    expect(res1b.status).toBe(201);
    expect(res1b.body.number).toBe(2);
  });

  it('ten parallel creations get ten distinct numbers', async () => {
    const { user: adv, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, adv.email, password);

    const promises = Array.from({ length: 10 }, () =>
      agent.post('/api/interviews').send({
        kind: 'INDIVIDUAL',
      }),
    );

    const results = await Promise.all(promises);
    for (const r of results) {
      expect(r.status).toBe(201);
    }

    const numbers = results.map((r) => r.body.number);
    const uniqueNumbers = new Set(numbers);
    expect(uniqueNumbers.size).toBe(10);
    expect(Math.min(...numbers)).toBe(1);
    expect(Math.max(...numbers)).toBe(10);
  });

  it('snapshot keeps the diagnosis as it was', async () => {
    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const adminAgent = await loginAgent(t, admin.email, adminPass);

    // Create official diagnosis
    const diagRes = await adminAgent.post('/api/admin/diagnoses').send({
      categoryAr: 'صعوبات التعلم',
      titleAr: 'عنوان تشخيص قديم',
      supports: [{ key: 's1', titleAr: 'أسلوب دعم قديم', bodyAr: 'شرح' }],
    });
    const diagId = diagRes.body.id;

    // Adviser creates interview with this diagnosis
    const { user: adv, password: advPass } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const advAgent = await loginAgent(t, adv.email, advPass);

    const intRes = await advAgent.post('/api/interviews').send({
      kind: 'INDIVIDUAL',
      diagnosisId: diagId,
    });
    expect(intRes.status).toBe(201);
    const intId = intRes.body.id;
    expect(intRes.body.diagnosisSnapshot.titleAr).toBe('عنوان تشخيص قديم');

    // Admin updates catalogue title
    await adminAgent.put(`/api/admin/diagnoses/${diagId}`).send({
      titleAr: 'عنوان تشخيص جديد معدل',
    });

    // Interview snapshot must retain old title
    const fetched = await advAgent.get(`/api/interviews/${intId}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.diagnosisSnapshot.titleAr).toBe('عنوان تشخيص قديم');
  });

  it('conduct records outcome and attendance for a group interview', async () => {
    const { user: adv, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, adv.email, password);

    // Create 2 students
    const [st1] = await t.db
      .insert(students)
      .values({
        adviserId: adv.id,
        fullName: 'طالب 1',
        normalizedName: 'طالب 1',
        birthDate: '2008-01-01',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();

    const [st2] = await t.db
      .insert(students)
      .values({
        adviserId: adv.id,
        fullName: 'طالب 2',
        normalizedName: 'طالب 2',
        birthDate: '2008-02-02',
        sex: 'F',
        status: 'ACTIVE',
      })
      .returning();

    const createRes = await agent.post('/api/interviews').send({
      kind: 'GROUP',
      studentIds: [st1!.id, st2!.id],
    });
    expect(createRes.status).toBe(201);
    const intId = createRes.body.id;
    expect(createRes.body.status).toBe('SCHEDULED');

    // Conduct
    const conductRes = await agent.post(`/api/interviews/${intId}/conduct`).send({
      conductedAt: new Date().toISOString(),
      tickedSupportKeys: ['s1'],
      notes: 'ملاحظات عامة حول المقابلة الجماعية',
      confidentialNotes: 'ملاحظة سرية خاصة جداً',
      outcome: 'CONTINUE',
      nextStep: 'جلسة متابعة الأسبوع القادم',
      attendance: [
        { studentId: st1!.id, present: true },
        { studentId: st2!.id, present: false },
      ],
    });
    expect(conductRes.status).toBe(200);
    expect(conductRes.body.status).toBe('DONE');
    expect(conductRes.body.outcome).toBe('CONTINUE');
    expect(conductRes.body.attendance).toHaveLength(2);
    expect(conductRes.body.attendance.find((a: { studentId: number }) => a.studentId === st1!.id).present).toBe(true);
    expect(conductRes.body.attendance.find((a: { studentId: number }) => a.studentId === st2!.id).present).toBe(false);
  });

  it('print view never contains confidential notes', async () => {
    const { user: adv, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, adv.email, password);

    const createRes = await agent.post('/api/interviews').send({
      kind: 'INDIVIDUAL',
    });
    const intId = createRes.body.id;

    const SECRET_TEXT = 'سر عائلي حساس لا يظهر في التقرير المطبوع';
    await agent.post(`/api/interviews/${intId}/conduct`).send({
      conductedAt: new Date().toISOString(),
      tickedSupportKeys: [],
      notes: 'ملاحظات عادية',
      confidentialNotes: SECRET_TEXT,
      outcome: 'RESOLVED',
    });

    // Full detail includes confidentialNotes for owner
    const fullRes = await agent.get(`/api/interviews/${intId}`);
    expect(fullRes.status).toBe(200);
    expect(fullRes.body.confidentialNotes).toBe(SECRET_TEXT);

    // Print export must NOT contain confidentialNotes anywhere
    const printRes = await agent.get(`/api/interviews/${intId}/print`);
    expect(printRes.status).toBe(200);
    expect(JSON.stringify(printRes.body)).not.toContain(SECRET_TEXT);
    expect(printRes.body.confidentialNotes).toBeUndefined();
  });

  it('owner isolation on GET /api/interviews/:id', async () => {
    const { user: u1, password: p1 } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const { user: u2, password: p2 } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent1 = await loginAgent(t, u1.email, p1);
    const agent2 = await loginAgent(t, u2.email, p2);

    const intRes = await agent1.post('/api/interviews').send({
      kind: 'INDIVIDUAL',
    });
    const intId = intRes.body.id;

    // Adviser 2 cannot read Adviser 1's interview
    const res = await agent2.get(`/api/interviews/${intId}`);
    expect(res.status).toBe(404);
  });

  describe('offline submit (2.23)', () => {
    async function setup() {
      const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId });
      const agent = await loginAgent(t, user.email, password);
      const [s] = await t.db
        .insert(students)
        .values({ adviserId: user.id, fullName: 'سارة', normalizedName: 'ساره', birthDate: '2009-01-01', sex: 'F', status: 'ACTIVE' })
        .returning();
      return { agent, studentId: s!.id };
    }

    const body = (studentId: number, clientSubmissionId: string) => ({
      clientSubmissionId,
      studentId,
      conductedAt: '2026-01-12T09:00:00.000Z',
      outcome: 'CONTINUE',
      notes: 'كُتبت دون اتصال',
    });

    it('replaying clientSubmissionId returns the first interview with 200', async () => {
      const { agent, studentId } = await setup();
      const id = 'a3bb189e-8bf9-4888-9912-ace4e6543002';
      const first = await agent.post('/api/interviews/submit').send(body(studentId, id));
      expect(first.status).toBe(201);
      expect(first.body).toMatchObject({ status: 'DONE', studentId, outcome: 'CONTINUE' });

      const replay = await agent.post('/api/interviews/submit').send({ ...body(studentId, id), notes: 'تغيّر' });
      expect(replay.status).toBe(200);
      expect(replay.body.id).toBe(first.body.id);
      expect(replay.body.notes).toBe('كُتبت دون اتصال');
      expect((await agent.get('/api/interviews')).body).toHaveLength(1);
    });

    it('two concurrent submits with the same id create one interview', async () => {
      const { agent, studentId } = await setup();
      const id = 'b4cc289e-8bf9-4888-9912-ace4e6543003';
      const [a, b] = await Promise.all([
        agent.post('/api/interviews/submit').send(body(studentId, id)),
        agent.post('/api/interviews/submit').send(body(studentId, id)),
      ]);
      expect([a.status, b.status].sort()).toEqual([200, 201]);
      expect(a.body.id).toBe(b.body.id);
      expect((await agent.get('/api/interviews')).body).toHaveLength(1);
    });

    it('a retry finishes a submission that was created but never conducted', async () => {
      const { agent, studentId } = await setup();
      const clientSubmissionId = 'd6ee489e-8bf9-4888-9912-ace4e6543005';
      // What an interrupted first attempt leaves behind: the interview exists with the id, still scheduled.
      const [row] = await t.db
        .select({ adviserId: students.adviserId })
        .from(students)
        .where(eq(students.id, studentId));
      await t.db.insert(interviews).values({
        adviserId: row!.adviserId,
        schoolYearId: currentId,
        number: 1,
        kind: 'INDIVIDUAL',
        studentId,
        status: 'SCHEDULED',
        clientSubmissionId,
      });
      const res = await agent.post('/api/interviews/submit').send(body(studentId, clientSubmissionId));
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ status: 'DONE', outcome: 'CONTINUE', notes: 'كُتبت دون اتصال' });
      // A third attempt is a plain replay.
      expect((await agent.post('/api/interviews/submit').send(body(studentId, clientSubmissionId))).status).toBe(200);
    });

    it('a draft for an existing interview conducts it', async () => {
      const { agent, studentId } = await setup();
      const planned = await agent.post('/api/interviews').send({ studentId });
      const res = await agent
        .post('/api/interviews/submit')
        .send({ ...body(studentId, 'c5dd389e-8bf9-4888-9912-ace4e6543004'), interviewId: planned.body.id });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ id: planned.body.id, status: 'DONE' });
    });
  });

  it('diagnosis snapshot includes resources and conduct saves selectedResourceIds', async () => {
    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const adminAgent = await loginAgent(t, admin.email, adminPass);

    const diagRes = await adminAgent.post('/api/admin/diagnoses').send({
      categoryAr: 'صعوبات التعلم',
      titleAr: 'عسر القراءة',
      supports: [{ key: 's1', titleAr: 'أسلوب دعم', bodyAr: 'شرح' }],
    });
    const diagId = diagRes.body.id;

    const ssRes = await adminAgent.post('/api/admin/support-students').send({
      nameAr: 'بطاقة القراءة',
    });
    const ssId = ssRes.body.id;
    await adminAgent.put(`/api/admin/diagnoses/${diagId}/support-students`).send({ ids: [ssId] });

    const { user: adv, password: advPass } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const advAgent = await loginAgent(t, adv.email, advPass);

    const intRes = await advAgent.post('/api/interviews').send({
      kind: 'INDIVIDUAL',
      diagnosisId: diagId,
    });
    expect(intRes.status).toBe(201);
    const intId = intRes.body.id;
    expect(intRes.body.diagnosisSnapshot.supportStudents).toHaveLength(1);
    expect(intRes.body.diagnosisSnapshot.supportStudents[0].nameAr).toBe('بطاقة القراءة');

    const conductRes = await advAgent.post(`/api/interviews/${intId}/conduct`).send({
      conductedAt: new Date().toISOString(),
      tickedSupportKeys: [],
      selectedResourceIds: {
        supportStudentIds: [ssId],
        supportCounselorIds: [],
        requiredProcedureIds: [],
        directionShedIds: [],
      },
      outcome: 'RESOLVED',
    });
    expect(conductRes.status).toBe(200);
    expect(conductRes.body.selectedResourceIds.supportStudentIds).toEqual([ssId]);

    const getRes = await advAgent.get(`/api/interviews/${intId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.selectedResourceIds.supportStudentIds).toEqual([ssId]);
  });
  describe('Interview start/end flow', () => {
    let agent: any;
    let studentId: number;
    let diagId: number;

    beforeEach(async () => {
      const { user: admin, password: adminPass } = await createUser(t.db, {
        role: 'ADMIN',
        status: 'ACTIVE',
        establishmentId,
      });
      const adminAgent = await loginAgent(t, admin.email, adminPass);

      const diagRes = await adminAgent.post('/api/admin/diagnoses').send({
        categoryAr: 'صعوبات التعلم',
        titleAr: 'عسر القراءة',
        supports: [{ key: 's1', titleAr: 'أسلوب دعم', bodyAr: 'شرح' }],
      });
      diagId = diagRes.body.id;

      const { user, password } = await createUser(t.db, {
        role: 'ADVISER',
        status: 'ACTIVE',
        establishmentId,
      });
      agent = await loginAgent(t, user.email, password);

      const [s] = await t.db
        .insert(students)
        .values({
          adviserId: user.id,
          fullName: 'طالب اختبار',
          normalizedName: 'طالب اختبار',
          birthDate: '2009-01-01',
          sex: 'M',
          status: 'ACTIVE',
        })
        .returning();
      studentId = s!.id;
    });

    it('start moves SCHEDULED → IN_PROGRESS and sets conductedAt', async () => {
      const created = await agent.post('/api/interviews').send({ kind: 'INDIVIDUAL', studentId });
      expect(created.body.status).toBe('SCHEDULED');

      const started = await agent.post(`/api/interviews/${created.body.id}/start`);
      expect(started.status).toBe(200);
      expect(started.body.status).toBe('IN_PROGRESS');
      expect(started.body.conductedAt).toBeTruthy();
    });

    it('start rejects already-done interview', async () => {
      const created = await agent.post('/api/interviews').send({ kind: 'INDIVIDUAL', studentId });
      await agent.post(`/api/interviews/${created.body.id}/conduct`).send({
        outcome: 'RESOLVED',
        tickedSupportKeys: [],
      });
      const res = await agent.post(`/api/interviews/${created.body.id}/start`);
      expect(res.status).toBe(409);
    });

    it('end moves IN_PROGRESS → DONE', async () => {
      const created = await agent.post('/api/interviews').send({ kind: 'INDIVIDUAL', studentId });
      await agent.post(`/api/interviews/${created.body.id}/start`);
      const ended = await agent.post(`/api/interviews/${created.body.id}/end`).send({ openNewInterview: false });
      expect(ended.status).toBe(200);
      expect(ended.body.current.status).toBe('DONE');
      expect(ended.body.next).toBeUndefined();
    });

    it('end with openNewInterview creates a cloned interview', async () => {
      const created = await agent.post('/api/interviews').send({
        kind: 'INDIVIDUAL',
        studentId,
        diagnosisId: diagId,
      });
      await agent.post(`/api/interviews/${created.body.id}/start`);
      const ended = await agent.post(`/api/interviews/${created.body.id}/end`).send({ openNewInterview: true });
      expect(ended.status).toBe(200);
      expect(ended.body.next).toBeDefined();
      expect(ended.body.next.parentId).toBe(created.body.id);
      expect(ended.body.next.studentId).toBe(studentId);
      expect(ended.body.next.diagnosisSnapshot.id).toBe(diagId);
      expect(ended.body.next.status).toBe('SCHEDULED');
    });

    it('end with openNewInterview inherits followUpId', async () => {
      const fu = await agent.post('/api/follow-ups').send({ studentId, titleAr: 'حالة' });
      const created = await agent.post(`/api/follow-ups/${fu.body.id}/interviews`);
      await agent.post(`/api/interviews/${created.body.id}/start`);
      const ended = await agent.post(`/api/interviews/${created.body.id}/end`).send({ openNewInterview: true });
      expect(ended.body.next.followUpId).toBe(fu.body.id);
    });

    it('cancel works from IN_PROGRESS', async () => {
      const created = await agent.post('/api/interviews').send({ kind: 'INDIVIDUAL', studentId });
      await agent.post(`/api/interviews/${created.body.id}/start`);
      const cancelled = await agent.post(`/api/interviews/${created.body.id}/cancel`);
      expect(cancelled.body.status).toBe('CANCELLED');
    });
  });

  describe('Interview support selection', () => {
    let agent: any;
    let studentId: number;
    let diagId: number;
    let supportStudent1Id: number;
    let supportStudent2Id: number;
    let proc1Id: number;

    beforeEach(async () => {
      const { user: admin, password: adminPass } = await createUser(t.db, {
        role: 'ADMIN',
        status: 'ACTIVE',
        establishmentId,
      });
      const adminAgent = await loginAgent(t, admin.email, adminPass);

      const diagRes = await adminAgent.post('/api/admin/diagnoses').send({
        categoryAr: 'صعوبات التعلم',
        titleAr: 'عسر الحساب',
        supports: [],
      });
      diagId = diagRes.body.id;

      const ss1 = await adminAgent.post('/api/admin/support-students').send({ nameAr: 'دعم 1' });
      supportStudent1Id = ss1.body.id;
      const ss2 = await adminAgent.post('/api/admin/support-students').send({ nameAr: 'دعم 2' });
      supportStudent2Id = ss2.body.id;
      const rp1 = await adminAgent.post('/api/admin/required-procedures').send({ nameAr: 'إجراء 1' });
      proc1Id = rp1.body.id;

      const { user, password } = await createUser(t.db, {
        role: 'ADVISER',
        status: 'ACTIVE',
        establishmentId,
      });
      agent = await loginAgent(t, user.email, password);

      const [s] = await t.db
        .insert(students)
        .values({
          adviserId: user.id,
          fullName: 'طالب دعم',
          normalizedName: 'طالب دعم',
          birthDate: '2009-01-01',
          sex: 'M',
          status: 'ACTIVE',
        })
        .returning();
      studentId = s!.id;
    });

    it('select and retrieve supports for an interview + diagnosis', async () => {
      const created = await agent.post('/api/interviews').send({
        kind: 'INDIVIDUAL',
        studentId,
        diagnosisId: diagId,
      });

      const selectRes = await agent.post(`/api/interviews/${created.body.id}/select-supports`).send({
        diagnosisId: diagId,
        supportStudentIds: [supportStudent1Id, supportStudent2Id],
        supportCounselorIds: [],
        requiredProcedureIds: [proc1Id],
        directionShedIds: [],
      });
      expect(selectRes.status).toBe(200);

      const getRes = await agent.get(`/api/interviews/${created.body.id}/select-supports/${diagId}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.supportStudentIds).toEqual([supportStudent1Id, supportStudent2Id]);
      expect(getRes.body.requiredProcedureIds).toEqual([proc1Id]);
    });

    it('second selectSupports call replaces (upsert)', async () => {
      const created = await agent.post('/api/interviews').send({ kind: 'INDIVIDUAL', studentId, diagnosisId: diagId });
      await agent.post(`/api/interviews/${created.body.id}/select-supports`).send({
        diagnosisId: diagId,
        supportStudentIds: [supportStudent1Id],
      });
      await agent.post(`/api/interviews/${created.body.id}/select-supports`).send({
        diagnosisId: diagId,
        supportStudentIds: [supportStudent2Id],
      });
      const getRes = await agent.get(`/api/interviews/${created.body.id}/select-supports/${diagId}`);
      expect(getRes.body.supportStudentIds).toEqual([supportStudent2Id]);
    });
  });

  describe('Full interview lifecycle (origin parity)', () => {
    it('complete flow: schedule → start → select supports → end with clone → conduct clone', async () => {
      // 1. Admin creates diagnosis with resources
      const { user: admin, password: adminPass } = await createUser(t.db, {
        role: 'ADMIN',
        status: 'ACTIVE',
        establishmentId,
      });
      const adminAgent = await loginAgent(t, admin.email, adminPass);

      const diagRes = await adminAgent.post('/api/admin/diagnoses').send({
        categoryAr: 'صعوبات التعلم',
        titleAr: 'عسر الكتابة',
        supports: [{ key: 's1', titleAr: 'عنوان الدعم', bodyAr: 'تفاصيل' }],
      });
      const diagId = diagRes.body.id;

      const ssRes = await adminAgent.post('/api/admin/support-students').send({
        nameAr: 'تمرين خط',
      });
      const ssId = ssRes.body.id;
      await adminAgent.put(`/api/admin/diagnoses/${diagId}/support-students`).send({ ids: [ssId] });

      // 2. Adviser creates follow-up for student
      const { user: adv, password: advPass } = await createUser(t.db, {
        role: 'ADVISER',
        status: 'ACTIVE',
        establishmentId,
      });
      const agent = await loginAgent(t, adv.email, advPass);

      const [s] = await t.db
        .insert(students)
        .values({
          adviserId: adv.id,
          fullName: 'طالب شامل',
          normalizedName: 'طالب شامل',
          birthDate: '2009-05-05',
          sex: 'M',
          status: 'ACTIVE',
        })
        .returning();
      const studentId = s!.id;

      const fuRes = await agent.post('/api/follow-ups').send({
        studentId,
        titleAr: 'متابعة دورية شاملة',
      });
      expect(fuRes.status).toBe(201);
      const fuId = fuRes.body.id;

      await t.db
        .update(followUps)
        .set({ openedOn: '2025-01-01', lastActivityOn: '2025-01-01' })
        .where(eq(followUps.id, fuId));

      // 3. Adviser creates interview linked to follow-up with diagnosis
      const intRes = await agent.post('/api/interviews').send({
        kind: 'INDIVIDUAL',
        studentId,
        diagnosisId: diagId,
      });
      expect(intRes.status).toBe(201);
      const intId = intRes.body.id;
      await t.db.update(interviews).set({ followUpId: fuId }).where(eq(interviews.id, intId));

      // 4. POST /interviews/:id/start → status IN_PROGRESS
      const startRes = await agent.post(`/api/interviews/${intId}/start`);
      expect(startRes.status).toBe(200);
      expect(startRes.body.status).toBe('IN_PROGRESS');
      expect(startRes.body.conductedAt).toBeTruthy();

      // 5. POST /interviews/:id/select-supports → save selections
      const selectRes = await agent.post(`/api/interviews/${intId}/select-supports`).send({
        diagnosisId: diagId,
        supportStudentIds: [ssId],
        supportCounselorIds: [],
        requiredProcedureIds: [],
        directionShedIds: [],
      });
      expect(selectRes.status).toBe(200);

      // 6. GET /interviews/:id/select-supports/:diagId → verify selections
      const getSupportsRes = await agent.get(`/api/interviews/${intId}/select-supports/${diagId}`);
      expect(getSupportsRes.status).toBe(200);
      expect(getSupportsRes.body.supportStudentIds).toEqual([ssId]);

      // 7. POST /interviews/:id/end { openNewInterview: true } → get current (DONE) + next
      const endRes = await agent.post(`/api/interviews/${intId}/end`).send({ openNewInterview: true });
      expect(endRes.status).toBe(200);
      expect(endRes.body.current.status).toBe('DONE');
      expect(endRes.body.next).toBeDefined();

      // 8. Verify next.parentId = current.id, next.followUpId = follow-up.id
      const next = endRes.body.next;
      expect(next.parentId).toBe(intId);
      expect(next.followUpId).toBe(fuId);
      expect(next.diagnosisSnapshot.id).toBe(diagId);
      expect(next.status).toBe('SCHEDULED');

      // 9. Follow-up lastActivityOn updated
      const [updatedFu] = await t.db.select().from(followUps).where(eq(followUps.id, fuId));
      expect(updatedFu?.lastActivityOn).toBe(todayInAlgiers());

      // 10. POST /interviews/:nextId/conduct → old path still works (skip start/end)
      const conductRes = await agent.post(`/api/interviews/${next.id}/conduct`).send({
        outcome: 'RESOLVED',
        tickedSupportKeys: [],
      });
      expect(conductRes.status).toBe(200);
      expect(conductRes.body.status).toBe('DONE');
      expect(conductRes.body.outcome).toBe('RESOLVED');
    });

    it('end() emits interview.done event and populates activity journal', async () => {
      const { user: adv, password: advPass } = await createUser(t.db, {
        role: 'ADVISER',
        status: 'ACTIVE',
        establishmentId,
      });
      const agent = await loginAgent(t, adv.email, advPass);
      const [s] = await t.db
        .insert(students)
        .values({
          adviserId: adv.id,
          fullName: 'طالب دفتر',
          normalizedName: 'طالب دفتر',
          birthDate: '2009-06-06',
          sex: 'F',
          status: 'ACTIVE',
        })
        .returning();

      const created = await agent.post('/api/interviews').send({
        kind: 'INDIVIDUAL',
        studentId: s!.id,
      });
      const id = created.body.id;
      await agent.post(`/api/interviews/${id}/start`);
      const endRes = await agent.post(`/api/interviews/${id}/end`).send({});
      expect(endRes.status).toBe(200);

      // Verify journal entry was generated via interview.done event
      const journalList = await agent.get('/api/journal');
      expect(journalList.status).toBe(200);
      expect(journalList.body.length).toBeGreaterThan(0);
      expect(journalList.body[0]).toMatchObject({
        sourceKind: 'INTERVIEW',
        sourceId: id,
      });
    });

    it('selectSupports with invalid diagnosisId returns 404 NOT_FOUND', async () => {
      const { user: adv, password: advPass } = await createUser(t.db, {
        role: 'ADVISER',
        status: 'ACTIVE',
        establishmentId,
      });
      const agent = await loginAgent(t, adv.email, advPass);
      const created = await agent.post('/api/interviews').send({
        kind: 'INDIVIDUAL',
      });
      const res = await agent.post(`/api/interviews/${created.body.id}/select-supports`).send({
        diagnosisId: 999999, // non-existent
        supportStudentIds: [],
        supportCounselorIds: [],
        requiredProcedureIds: [],
        directionShedIds: [],
      });
      expect(res.status).toBe(404);
    });

    it('offline submit retry on IN_PROGRESS interview conducts and completes it', async () => {
      const { user: adv, password: advPass } = await createUser(t.db, {
        role: 'ADVISER',
        status: 'ACTIVE',
        establishmentId,
      });
      const agent = await loginAgent(t, adv.email, advPass);
      const subId = 'a0000000-0000-0000-0000-000000000001';

      // 1. Create interview and start it (moves to IN_PROGRESS)
      const created = await agent.post('/api/interviews').send({
        kind: 'INDIVIDUAL',
      });
      const intId = created.body.id;
      await agent.post(`/api/interviews/${intId}/start`);

      // 2. Claim it with clientSubmissionId
      await t.db.update(interviews).set({ clientSubmissionId: subId }).where(eq(interviews.id, intId));

      // 3. Retry submit with the same clientSubmissionId while status is IN_PROGRESS
      const retry = await agent.post('/api/interviews/submit').send({
        clientSubmissionId: subId,
        interviewId: intId,
        conductedAt: '2026-01-12T09:00:00.000Z',
        outcome: 'RESOLVED',
        notes: 'ملاحظات المحاولة المتكررة',
      });
      expect(retry.status).toBe(201);
      expect(retry.body.status).toBe('DONE');
      expect(retry.body.outcome).toBe('RESOLVED');

      // 4. Replaying again now returns 200 with created: false
      const replay = await agent.post('/api/interviews/submit').send({
        clientSubmissionId: subId,
        interviewId: intId,
        conductedAt: '2026-01-12T09:00:00.000Z',
        outcome: 'RESOLVED',
        notes: 'ملاحظات',
      });
      expect(replay.status).toBe(200);
      expect(replay.body.status).toBe('DONE');
    });

    it('conduct persists durationSeconds and activityLogs, and end(openNewInterview) works on DONE interview', async () => {
      const { user: adv, password: advPass } = await createUser(t.db, {
        role: 'ADVISER',
        status: 'ACTIVE',
        establishmentId,
      });
      const agent = await loginAgent(t, adv.email, advPass);

      const created = await agent.post('/api/interviews').send({
        kind: 'INDIVIDUAL',
        withParent: true,
        notes: 'مقابلة أولية',
      });
      expect(created.status).toBe(201);
      expect(created.body.withParent).toBe(true);
      const id = created.body.id;

      const conducted = await agent.post(`/api/interviews/${id}/conduct`).send({
        outcome: 'CONTINUE',
        durationSeconds: 425,
        activityLogs: [{ id: '1', text: 'فتح المورد', time: '02:15' }],
      });
      expect(conducted.status).toBe(200);
      expect(conducted.body.status).toBe('DONE');
      expect(conducted.body.durationSeconds).toBe(425);
      expect(conducted.body.activityLogs).toHaveLength(1);

      const ended = await agent.post(`/api/interviews/${id}/end`).send({ openNewInterview: true });
      expect(ended.status).toBe(200);
      expect(ended.body.next).toBeDefined();
      expect(ended.body.next.status).toBe('SCHEDULED');
      expect(ended.body.next.parentId).toBe(id);
      expect(ended.body.next.withParent).toBe(true);

      const listRes = await agent.get('/api/interviews?page=1&limit=25&withParent=true');
      expect(listRes.status).toBe(200);
      expect(listRes.body.total).toBe(2);
      expect(listRes.body.counts).toMatchObject({ all: 2, done: 1, scheduled: 1 });
    });
  });
});

