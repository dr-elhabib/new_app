import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { classes, enrollments, grades, professors, professorAssignments, runs, students } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { makeXlsx } from './support/make-xlsx';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('Grade Completeness Board & Term Lock (2.10)', () => {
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

  it('completeness board lists each class with percent', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    // Create a class
    const [cls] = await t.db
      .insert(classes)
      .values({
        adviserId: user.id,
        schoolYearId: currentId,
        code: '1AS1',
        level: '1AS',
      })
      .returning();

    // Create 2 students and enroll them
    const [st1] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'طالب أول',
        normalizedName: 'طالب اول',
        birthDate: '2008-01-01',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();

    const [st2] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'طالب ثاني',
        normalizedName: 'طالب ثاني',
        birthDate: '2008-02-02',
        sex: 'F',
        status: 'ACTIVE',
      })
      .returning();

    await t.db.insert(enrollments).values([
      { studentId: st1!.id, schoolYearId: currentId, classId: cls!.id },
      { studentId: st2!.id, schoolYearId: currentId, classId: cls!.id },
    ]);

    // Assign 2 professors with MATH and AR to this class
    const [p1] = await t.db
      .insert(professors)
      .values({
        adviserId: user.id,
        fullName: 'أستاذ الرياضيات',
        normalizedName: 'استاذ الرياضيات',
        subjectCode: 'MATH',
      })
      .returning();

    const [p2] = await t.db
      .insert(professors)
      .values({
        adviserId: user.id,
        fullName: 'أستاذ العربية',
        normalizedName: 'استاذ العربية',
        subjectCode: 'AR',
      })
      .returning();

    await t.db.insert(professorAssignments).values([
      { professorId: p1!.id, classId: cls!.id, subjectCode: 'MATH', schoolYearId: currentId },
      { professorId: p2!.id, classId: cls!.id, subjectCode: 'AR', schoolYearId: currentId },
    ]);

    // Insert marks for MATH for st1 & st2 (complete), but AR only for st1 (incomplete)
    await t.db.insert(grades).values([
      {
        adviserId: user.id,
        schoolYearId: currentId,
        term: 'T1',
        studentId: st1!.id,
        classId: cls!.id,
        subjectCode: 'MATH',
        mark: '15.00',
        isAbsent: false,
      },
      {
        adviserId: user.id,
        schoolYearId: currentId,
        term: 'T1',
        studentId: st2!.id,
        classId: cls!.id,
        subjectCode: 'MATH',
        isAbsent: true, // absent counts as present
      },
      {
        adviserId: user.id,
        schoolYearId: currentId,
        term: 'T1',
        studentId: st1!.id,
        classId: cls!.id,
        subjectCode: 'AR',
        mark: '12.00',
        isAbsent: false,
      },
    ]);

    const res = await agent.get('/api/grades/completeness?term=T1');
    expect(res.status).toBe(200);
    expect(res.body.locked).toBe(false);
    expect(res.body.classes).toHaveLength(1);
    expect(res.body.classes[0]).toEqual({
      classId: cls!.id,
      classCode: '1AS1',
      subjectsComplete: 1,
      subjectsTotal: 2,
      percent: 50,
      missingSubjects: ['AR'],
    });
  });

  it('locking T1 blocks grid edits and imports with 409 TERM_LOCKED', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    // Create a class & student
    const [cls] = await t.db
      .insert(classes)
      .values({
        adviserId: user.id,
        schoolYearId: currentId,
        code: '1AS1',
        level: '1AS',
      })
      .returning();

    const [st1] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'طالب أول',
        normalizedName: 'طالب اول',
        birthDate: '2008-01-01',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();

    await t.db.insert(enrollments).values({
      studentId: st1!.id,
      schoolYearId: currentId,
      classId: cls!.id,
    });

    // Lock T1
    const lockRes = await agent.post('/api/grades/lock').send({ term: 'T1' });
    expect(lockRes.status).toBe(204);

    // Trying to lock T1 again returns 409 TERM_LOCKED
    const relockRes = await agent.post('/api/grades/lock').send({ term: 'T1' });
    expect(relockRes.status).toBe(409);
    expect(relockRes.body.code).toBe('TERM_LOCKED');

    // Completeness board shows locked: true
    const compRes = await agent.get('/api/grades/completeness?term=T1');
    expect(compRes.status).toBe(200);
    expect(compRes.body.locked).toBe(true);

    // Grid batch edit on T1 should fail with 409 TERM_LOCKED
    const editRes = await agent.put('/api/grades/batch').send({
      term: 'T1',
      changes: [
        {
          studentId: st1!.id,
          subjectCode: 'MATH',
          mark: 18,
          isAbsent: false,
        },
      ],
    });
    expect(editRes.status).toBe(409);
    expect(editRes.body.code).toBe('TERM_LOCKED');

    // Import on T1 should fail on commit with 409 TERM_LOCKED
    const workbook = await makeXlsx([
      ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات'],
      ['طالب أول', '2008-01-01', '14'],
    ]);

    const uploadRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', workbook, 'grades.xlsx');
    expect(uploadRes.status).toBe(201);
    const fileId = uploadRes.body.id;

    const checkRes = await agent
      .post('/api/imports/GRADES/check')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '1AS1' } });
    expect(checkRes.status).toBe(200);
    const batchId = checkRes.body.batchId;

    const commitRes = await agent
      .post(`/api/imports/GRADES/commit`)
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '1AS1' } });
    expect(commitRes.status).toBe(409);
    expect(commitRes.body.code).toBe('TERM_LOCKED');
  });

  it('unlock T1 stales only T1 runs of this adviser', async () => {
    const { user: u1, password: p1 } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const { user: u2 } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent1 = await loginAgent(t, u1.email, p1);

    // Seed runs:
    // u1 T1 SUCCEEDED
    const [r1] = await t.db
      .insert(runs)
      .values({
        adviserId: u1.id,
        schoolYearId: currentId,
        analysisCode: 'TEST_A',
        term: 'T1',
        status: 'SUCCEEDED',
        progress: 100,
        inputs: {},
      })
      .returning();

    // u1 T2 SUCCEEDED
    const [r2] = await t.db
      .insert(runs)
      .values({
        adviserId: u1.id,
        schoolYearId: currentId,
        analysisCode: 'TEST_B',
        term: 'T2',
        status: 'SUCCEEDED',
        progress: 100,
        inputs: {},
      })
      .returning();

    // u2 T1 SUCCEEDED
    const [r3] = await t.db
      .insert(runs)
      .values({
        adviserId: u2.id,
        schoolYearId: currentId,
        analysisCode: 'TEST_A',
        term: 'T1',
        status: 'SUCCEEDED',
        progress: 100,
        inputs: {},
      })
      .returning();

    // Lock T1 first
    await agent1.post('/api/grades/lock').send({ term: 'T1' });

    // Unlock T1
    const unlockRes = await agent1.post('/api/grades/unlock').send({ term: 'T1' });
    expect(unlockRes.status).toBe(200);
    expect(unlockRes.body).toEqual({ staleRuns: 1 });

    // Check status in DB
    const [dbR1] = await t.db.select().from(runs).where(eq(runs.id, r1!.id));
    const [dbR2] = await t.db.select().from(runs).where(eq(runs.id, r2!.id));
    const [dbR3] = await t.db.select().from(runs).where(eq(runs.id, r3!.id));

    expect(dbR1!.status).toBe('STALE');
    expect(dbR2!.status).toBe('SUCCEEDED');
    expect(dbR3!.status).toBe('SUCCEEDED');
  });
});
