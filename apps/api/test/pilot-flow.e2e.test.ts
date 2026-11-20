import { eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_SUBJECTS, schoolYears, students, subscriptions, users } from '../src/db/schema/index';
import { seedAnalysisRules } from '../src/db/seeds/analysis-rules';
import { createTestApp, type TestApp } from './support/app';
import { makeXlsx } from './support/make-xlsx';
import { samples } from './support/sample-files';
import { SchoolYearService } from '../src/access/school-year.service';
import { createEstablishment, createUser, loginAgent } from './support/users';

/**
 * The phase 2 pilot journey (2.27), API level: one adviser from sign-up to a
 * working year. Stages share state and run in order; every response is asserted
 * for its expected status and the one thing that stage is for.
 */
describe('pilot journey: sign-up to a working year', () => {
  let t: TestApp;
  let establishmentId: number;
  let pastId: number;
  let yearStart: string;
  let admin: Agent;
  let adviser: Agent;
  let adviserId: number;
  let taskId: number;
  let interviewId: number;
  let saraId: number;
  let ahmedId: number;

  const nameOf = (code: string) => DEFAULT_SUBJECTS.find((s) => s.code === code)!.nameAr;
  const upload = async (agent: Agent, rows: unknown[][], name: string): Promise<number> => {
    const res = await agent
      .post('/api/files?kind=SPREADSHEET')
      .attach('file', await makeXlsx(rows), name);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.id as number;
  };

  beforeAll(async () => {
    t = await createTestApp();
    await t.reset();
    establishmentId = await createEstablishment(t.db);
    // Years built around today, so the trial (which runs to the end of the current year) is live on any date.
    const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
    const [past, current] = await t.db
      .insert(schoolYears)
      .values([
        { label: '1999/2000', order: 1, startsOn: day(-465), endsOn: day(-110), published: true },
        { label: '2000/2001', order: 2, startsOn: day(-100), endsOn: day(200), published: true },
      ])
      .returning();
    pastId = past!.id;
    yearStart = current!.startsOn;
    t.app.get(SchoolYearService).invalidate();
    const a = await createUser(t.db, { role: 'ADMIN', status: 'ACTIVE', establishmentId });
    admin = await loginAgent(t, a.user.email, a.password);
  });
  afterAll(async () => {
    await t.close();
  });

  it('1. sign-up creates a pending adviser who uploads the attestation', async () => {
    const signUp = await t
      .http()
      .post('/api/auth/sign-up')
      .set('x-oriachad', '1')
      .send({
        fullName: 'أمينة بن علي',
        phone: '0551234567',
        email: 'amina@pilot.local',
        password: 'Passw0rd-valid',
        establishmentId,
        schoolType: 'SECONDARY',
      });
    expect(signUp.status, JSON.stringify(signUp.body)).toBe(201);
    expect(signUp.body.user.status).toBe('PENDING');
    adviserId = signUp.body.user.id;

    adviser = await loginAgent(t, 'amina@pilot.local', 'Passw0rd-valid');
    const file = await adviser.post('/api/files?kind=ATTESTATION').attach('file', samples.pdf, 'attestation.pdf');
    expect(file.status, JSON.stringify(file.body)).toBe(201);
    const put = await adviser.put('/api/auth/attestation').send({ fileId: file.body.id });
    expect(put.status, JSON.stringify(put.body)).toBe(204);
  });

  it('2. admin publishes a card and a rule set, then activates: cards copied, trial granted', async () => {
    await seedAnalysisRules(t.db);
    const card = await admin.post('/api/admin/cards').send({
      code: 'PILOT_TERM1',
      titleAr: 'تحليل نتائج الفصل الأول',
      category: 'ORIENTATION',
      audience: 'ALL',
      steps: [
        { position: 1, titleAr: 'اكتمال النتائج', kind: 'CHECK', target: 'grades.complete?term=T1', dependsOnPositions: [] },
        { position: 2, titleAr: 'عرض النتائج على المدير', kind: 'MANUAL', target: null, dependsOnPositions: [1] },
      ],
    });
    expect(card.status, JSON.stringify(card.body)).toBe(201);
    const published = await admin
      .post(`/api/admin/cards/${card.body.id}/publish`)
      .send({ target: { kind: 'ALL' }, noteAr: 'النشر الأول' });
    expect(published.status, JSON.stringify(published.body)).toBe(200);

    const activated = await admin.post('/api/admin/members/activate').send({ userIds: [adviserId] });
    expect(activated.status, JSON.stringify(activated.body)).toBe(200);
    expect(activated.body.activated).toBe(1);

    const cards = await adviser.get('/api/cards');
    expect(cards.status, JSON.stringify(cards.body)).toBe(200);
    expect(cards.body).toHaveLength(1);
    expect(cards.body[0]).toMatchObject({ origin: 'REFERENCE', stepsCount: 2 });
    const [user] = await t.db.select().from(users).where(eq(users.id, adviserId));
    expect(user!.status).toBe('ACTIVE');
    expect(await t.db.select().from(subscriptions).where(eq(subscriptions.userId, adviserId))).toHaveLength(1);
  });

  it('3. profile and staff', async () => {
    const profile = await adviser.put('/api/profile').send({
      regime: 'DEMI_PENSION',
      phone: '0555123456',
      email: 'school@pilot.dz',
      address: 'شارع فلسطين',
    });
    expect(profile.status, JSON.stringify(profile.body)).toBe(200);
    const staff = await adviser.post('/api/staff').send({
      role: 'DIRECTOR',
      fullName: 'أحمد العربي',
      phone: '0666112233',
      email: 'director@pilot.dz',
    });
    expect(staff.status, JSON.stringify(staff.body)).toBe(201);
  });

  it('4. student import creates the class, then its break slots are set', async () => {
    const fileId = await upload(
      adviser,
      [
        ['رقم التعريف', 'اللقب والاسم', 'تاريخ الميلاد', 'الجنس', 'القسم', 'الإعادة'],
        ['1001', 'أحمد بن علي', '2008-02-01', 'ذكر', '1AS1', 'لا'],
        ['1002', 'سارة بن عمر', '2008-03-02', 'أنثى', '1AS1', 'لا'],
        ['1003', 'ياسين مرابط', '2008-04-03', 'ذكر', '1AS1', 'لا'],
        ['1004', 'ليلى قادري', '2008-05-04', 'أنثى', '1AS1', 'لا'],
      ],
      'students.xlsx',
    );
    const check = await adviser.post('/api/imports/STUDENTS/check').send({ fileId });
    expect(check.status, JSON.stringify(check.body)).toBe(200);
    expect(check.body.canCommit).toBe(true);
    const commit = await adviser.post('/api/imports/STUDENTS/commit').send({ fileId });
    expect(commit.status, JSON.stringify(commit.body)).toBe(200);
    expect(commit.body.committed).toBe(4);

    const classes = await adviser.get('/api/classes');
    expect(classes.status, JSON.stringify(classes.body)).toBe(200);
    expect(classes.body).toHaveLength(1);
    const patch = await adviser.patch(`/api/classes/${classes.body[0].id}`).send({ breakSlots: [{ day: 0, period: 3 }] });
    expect(patch.status, JSON.stringify(patch.body)).toBe(200);

    const rows = await t.db.select().from(students).where(eq(students.adviserId, adviserId));
    saraId = rows.find((s) => s.fullName === 'سارة بن عمر')!.id;
    ahmedId = rows.find((s) => s.fullName === 'أحمد بن علي')!.id;
  });

  it('5. professor import creates the professor and the class assignment', async () => {
    const fileId = await upload(
      adviser,
      [
        ['اللقب والاسم', 'المادة', 'الأقسام'],
        ['محمد بن يوسف', 'رياضيات', '1AS1'],
      ],
      'professors.xlsx',
    );
    const commit = await adviser.post('/api/imports/PROFESSORS/commit').send({ fileId });
    expect(commit.status, JSON.stringify(commit.body)).toBe(200);
    expect(commit.body.committed).toBe(1);
  });

  it("6. last year's grades import into the previous year", async () => {
    const fileId = await upload(
      adviser,
      [
        ['اللقب والاسم', 'تاريخ الميلاد', nameOf('AR'), nameOf('FR'), nameOf('MATH')],
        ['أحمد بن علي', '2008-02-01', '9', '12', '14'],
        ['سارة بن عمر', '2008-03-02', '11', '13', '15'],
        ['ياسين مرابط', '2008-04-03', '8', '14', '15'],
      ],
      'past-grades.xlsx',
    );
    const options = { term: 'T1', classCode: '1AS1' };
    const check = await adviser
      .post('/api/imports/GRADES/check')
      .set('x-school-year', String(pastId))
      .send({ fileId, options });
    expect(check.status, JSON.stringify(check.body)).toBe(200);
    expect(check.body.canCommit).toBe(true);
    const commit = await adviser
      .post('/api/imports/GRADES/commit')
      .set('x-school-year', String(pastId))
      .send({ fileId, options });
    expect(commit.status, JSON.stringify(commit.body)).toBe(200);
    expect(commit.body.committed).toBe(3);
  });

  it('7. past schooling: matches by diagnosis, one student without data, a group is created', async () => {
    const res = await adviser.get('/api/analyses/past-schooling?run=true');
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.readiness.some((r: { level: string }) => r.level === 'BLOCKING')).toBe(false);
    expect(res.body.readiness).toContainEqual(
      expect.objectContaining({ code: 'STUDENTS_WITHOUT_LAST_YEAR_DATA', count: 1 }),
    );
    const proposals = res.body.result.proposedGroups as Array<{ ruleId: number; studentIds: number[] }>;
    expect(proposals.map((p) => p.studentIds.length).sort()).toEqual([1, 2]);

    const two = proposals.find((p) => p.studentIds.length === 2)!;
    const group = await adviser.post('/api/analyses/past-schooling/groups').send({ ruleId: two.ruleId });
    expect(group.status, JSON.stringify(group.body)).toBe(201);
    expect(group.body.membersCount).toBe(2);
  });

  it('8. term 1 import: an unmatched spelling is confirmed once, then the file commits', async () => {
    const fileId = await upload(
      adviser,
      [
        ['اللقب والاسم', 'تاريخ الميلاد', nameOf('MATH')],
        ['أحمد بن علي', '2008-02-01', '14'],
        ['سارة بن عمرو', '2008-03-02', '15'],
        ['ياسين مرابط', '2008-04-03', '13'],
        ['ليلى قادري', '2008-05-04', '16'],
      ],
      't1.xlsx',
    );
    const options = { term: 'T1', classCode: '1AS1' };
    const check = await adviser.post('/api/imports/GRADES/check').send({ fileId, options });
    expect(check.status, JSON.stringify(check.body)).toBe(200);
    expect(check.body.canCommit).toBe(false);
    expect(check.body.issues).toContainEqual(expect.objectContaining({ code: 'STUDENT_UNMATCHED', value: 'سارة بن عمرو' }));
    const refused = await adviser.post('/api/imports/GRADES/commit').send({ fileId, options });
    expect(refused.status, JSON.stringify(refused.body)).toBe(400);

    const match = await adviser
      .post('/api/grades/matches')
      .send({ items: [{ rawName: 'سارة بن عمرو', birthDate: '2008-03-02', studentId: saraId }] });
    expect(match.status, JSON.stringify(match.body)).toBe(204);
    const commit = await adviser.post('/api/imports/GRADES/commit').send({ fileId, options });
    expect(commit.status, JSON.stringify(commit.body)).toBe(200);
    expect(commit.body.committed).toBe(4);
  });

  it('9. completeness is 100% and the term is locked', async () => {
    const board = await adviser.get('/api/grades/completeness?term=T1');
    expect(board.status, JSON.stringify(board.body)).toBe(200);
    expect(board.body.classes[0].percent).toBe(100);
    const lock = await adviser.post('/api/grades/lock').send({ term: 'T1' });
    expect(lock.status, JSON.stringify(lock.body)).toBe(204);
    expect((await adviser.get('/api/grades/completeness?term=T1')).body.locked).toBe(true);
  });

  it('10. the year program is built from the cards', async () => {
    const build = await adviser.post('/api/program/year/build');
    expect(build.status, JSON.stringify(build.body)).toBe(200);
    expect(build.body).toEqual({ created: 1, skipped: 0 });
    const list = await adviser.get('/api/program/year');
    expect(list.body).toHaveLength(1);
    taskId = list.body[0].id;
  });

  it('11. a task runs to the end and its journal entry appears', async () => {
    expect((await adviser.post(`/api/tasks/${taskId}/start`)).status).toBe(200);
    const task = await adviser.get(`/api/tasks/${taskId}`);
    expect(task.status, JSON.stringify(task.body)).toBe(200);
    expect(task.body.steps[0]).toMatchObject({ kind: 'CHECK', done: true });
    const step = await adviser
      .post(`/api/tasks/${taskId}/steps/2/done`)
      .send({ doneOn: yearStart, note: 'عُرضت على المدير' });
    expect(step.status, JSON.stringify(step.body)).toBe(200);
    const done = await adviser.post(`/api/tasks/${taskId}/done`).send({ doneOn: yearStart });
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    expect(done.body.status).toBe('DONE');

    const journal = await adviser.get('/api/journal');
    expect(journal.status, JSON.stringify(journal.body)).toBe(200);
    const journalItems = Array.isArray(journal.body) ? journal.body : journal.body.items;
    expect(journalItems).toContainEqual(expect.objectContaining({ activityType: 'TASK', sourceKind: 'TASK', sourceId: taskId }));
  });

  it('12. an interview is scheduled and submitted twice: one interview', async () => {
    const scheduled = await adviser.post('/api/interviews').send({ studentId: ahmedId });
    expect(scheduled.status, JSON.stringify(scheduled.body)).toBe(201);
    interviewId = scheduled.body.id;
    const body = {
      clientSubmissionId: '5f1c2d3e-8bf9-4888-9912-ace4e6543999',
      interviewId,
      outcome: 'CONTINUE',
      conductedAt: `${yearStart}T09:00:00.000Z`,
      notes: 'كُتبت دون اتصال',
    };
    const first = await adviser.post('/api/interviews/submit').send(body);
    expect(first.status, JSON.stringify(first.body)).toBe(201);
    const second = await adviser.post('/api/interviews/submit').send(body);
    expect(second.status, JSON.stringify(second.body)).toBe(200);
    expect(second.body.id).toBe(first.body.id);
    const list = await adviser.get('/api/interviews');
    const interviewItems = Array.isArray(list.body) ? list.body : list.body.items;
    expect(interviewItems.filter((i: { status: string }) => i.status === 'DONE')).toHaveLength(1);
  });

  it('13. a follow-up is opened from the interview and its timeline lists it', async () => {
    const open = await adviser
      .post('/api/follow-ups')
      .send({ studentId: ahmedId, titleAr: 'متابعة أحمد', fromInterviewId: interviewId });
    expect(open.status, JSON.stringify(open.body)).toBe(201);
    const timeline = await adviser.get(`/api/follow-ups/${open.body.id}/timeline`);
    expect(timeline.status, JSON.stringify(timeline.body)).toBe(200);
    expect(timeline.body).toContainEqual(expect.objectContaining({ kind: 'INTERVIEW', interviewId }));
  });

  it('14. the annual journal report is not empty', async () => {
    const report = await adviser.get('/api/journal/reports/annual');
    expect(report.status, JSON.stringify(report.body)).toBe(200);
    expect(report.body.rows.length).toBeGreaterThan(0);
    expect(report.body.rows.reduce((n: number, r: { count: number }) => n + r.count, 0)).toBeGreaterThanOrEqual(2);
  });

  it('15. the dashboard setup checklist is complete', async () => {
    const today = await adviser.get('/api/dashboard/today');
    expect(today.status, JSON.stringify(today.body)).toBe(200);
    expect(today.body.setup).toEqual({
      profile: true,
      staff: true,
      students: true,
      classes: true,
      professors: true,
      yearProgram: true,
    });
  });
});
