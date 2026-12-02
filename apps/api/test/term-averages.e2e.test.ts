import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { classes, students, termAverages } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { seedGoldenStudents } from './support/golden';
import { makeXlsx } from './support/make-xlsx';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

/** The official term average (المعدل الفصلي, decision D1): imported, typed, and read back. */
describe('term averages', () => {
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
    establishmentId = await createEstablishment(t.db, 'متوسطة الاختبار', 'MIDDLE');
    await createCurrentYear(t);
  });

  async function adviserWithGolden() {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);
    await seedGoldenStudents(t, agent);
    return { agent, adviserId: user.id };
  }

  async function importSheet(agent: Awaited<ReturnType<typeof adviserWithGolden>>['agent'], rows: unknown[][], term = 'T2') {
    const upload = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', await makeXlsx(rows), 'ministry.xlsx');
    const fileId = upload.body.id as number;
    const options = { term, classCode: '4AM1' };
    const check = await agent.post('/api/imports/GRADES/check').set('x-oriachad', '1').send({ fileId, options });
    const commit = check.body.canCommit
      ? await agent.post('/api/imports/GRADES/commit').set('x-oriachad', '1').send({ fileId, options })
      : null;
    return { check, commit };
  }

  const studentId = async (adviserId: number, fullName: string) => {
    const [row] = await t.db
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.adviserId, adviserId), eq(students.fullName, fullName)));
    return row!.id;
  };

  it('imports only the average of the imported term, as IMPORTED', async () => {
    const { agent, adviserId } = await adviserWithGolden();
    const { check, commit } = await importSheet(agent, [
      ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات ف 2', 'معدل الفصل 1', 'معدل الفصل 2'],
      ['أحمد بن زهرة', '2011-04-01', '14', '11,25', '12,75'],
    ]);
    expect(check.body.canCommit).toBe(true);
    expect(commit?.status).toBe(200);

    const rows = await t.db.select().from(termAverages);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      adviserId,
      term: 'T2',
      studentId: await studentId(adviserId, 'أحمد بن زهرة'),
      value: '12.75',
      source: 'IMPORTED',
    });
  });

  it('an average out of range blocks the import as AVERAGE_OUT_OF_RANGE', async () => {
    const { agent } = await adviserWithGolden();
    const { check } = await importSheet(agent, [
      ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات', 'المعدل'],
      ['أحمد بن زهرة', '2011-04-01', '14', '25'],
    ]);
    expect(check.body.canCommit).toBe(false);
    expect(check.body.issues).toContainEqual(
      expect.objectContaining({ code: 'AVERAGE_OUT_OF_RANGE', row: 2, value: '25' }),
    );
  });

  it('a blank average on re-import removes the stored one; a sheet without the column keeps it', async () => {
    const { agent, adviserId } = await adviserWithGolden();
    const header = ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات', 'المعدل'];
    await importSheet(agent, [header, ['أحمد بن زهرة', '2011-04-01', '14', '13']]);
    expect(await t.db.select().from(termAverages)).toHaveLength(1);

    // No average column at all: the stored average is not touched.
    await importSheet(agent, [
      ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات'],
      ['أحمد بن زهرة', '2011-04-01', '15'],
    ]);
    expect(await t.db.select().from(termAverages)).toHaveLength(1);

    // The column is there but blank for this student: the computed average takes over again.
    await importSheet(agent, [header, ['أحمد بن زهرة', '2011-04-01', '15', '']]);
    const left = await t.db
      .select()
      .from(termAverages)
      .where(eq(termAverages.studentId, await studentId(adviserId, 'أحمد بن زهرة')));
    expect(left).toHaveLength(0);
  });

  it('the grid returns the stored average; a typed average is MANUAL and null removes it', async () => {
    const { agent, adviserId } = await adviserWithGolden();
    await importSheet(agent, [
      ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات', 'المعدل'],
      ['أحمد بن زهرة', '2011-04-01', '14', '13.5'],
    ]);
    const sid = await studentId(adviserId, 'أحمد بن زهرة');
    const [cls] = await t.db
      .select({ id: classes.id })
      .from(classes)
      .where(and(eq(classes.adviserId, adviserId), eq(classes.code, '4AM1')));

    const grid = await agent.get(`/api/grades?classId=${cls!.id}&term=T2`);
    expect(grid.status).toBe(200);
    const row = grid.body.rows.find((r: { studentId: number }) => r.studentId === sid);
    expect(row.average).toEqual({ value: 13.5, source: 'IMPORTED' });

    const typed = await agent
      .put('/api/grades/batch')
      .set('x-oriachad', '1')
      .send({ term: 'T2', changes: [], averages: [{ studentId: sid, value: 14.25 }] });
    expect(typed.status).toBe(200);
    expect(typed.body.updated).toBe(1);
    const afterTyping = await agent.get(`/api/grades?classId=${cls!.id}&term=T2`);
    expect(afterTyping.body.rows.find((r: { studentId: number }) => r.studentId === sid).average).toEqual({
      value: 14.25,
      source: 'MANUAL',
    });

    await agent
      .put('/api/grades/batch')
      .set('x-oriachad', '1')
      .send({ term: 'T2', changes: [], averages: [{ studentId: sid, value: null }] });
    const afterClearing = await agent.get(`/api/grades?classId=${cls!.id}&term=T2`);
    expect(afterClearing.body.rows.find((r: { studentId: number }) => r.studentId === sid).average).toBeNull();
  });

  it("adviser B cannot type an average for adviser A's student", async () => {
    const a = await adviserWithGolden();
    const sid = await studentId(a.adviserId, 'أحمد بن زهرة');
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agentB = await loginAgent(t, user.email, password);

    const res = await agentB
      .put('/api/grades/batch')
      .set('x-oriachad', '1')
      .send({ term: 'T1', changes: [], averages: [{ studentId: sid, value: 12 }] });
    expect(res.status).toBe(404);
    expect(await t.db.select().from(termAverages)).toHaveLength(0);
  });

  it('a typed average on a locked term is refused', async () => {
    const { agent, adviserId } = await adviserWithGolden();
    const sid = await studentId(adviserId, 'أحمد بن زهرة');
    const lock = await agent.post('/api/grades/lock').set('x-oriachad', '1').send({ term: 'T1' });
    expect(lock.status).toBe(204);

    const res = await agent
      .put('/api/grades/batch')
      .set('x-oriachad', '1')
      .send({ term: 'T1', changes: [], averages: [{ studentId: sid, value: 12 }] });
    expect(res.status).toBe(409);
    expect(await t.db.select().from(termAverages)).toHaveLength(0);
  });
});
