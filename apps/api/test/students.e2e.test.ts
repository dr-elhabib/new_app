import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { classes, enrollments, students } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { makeXlsx } from './support/make-xlsx';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';
import { LEVEL_ID, STREAM_ID } from './support/db';

describe('students & classes domain and import', () => {
  let t: TestApp;
  let establishmentId: number;
  let currentId: number;
  let pastId: number;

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
    pastId = years.pastId;
  });

  it('check lists missing classes 1AS7 and 2AS5 before anything is created', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    const workbook = await makeXlsx([
      ['رقم التعريف', 'اللقب والاسم', 'تاريخ الميلاد', 'الجنس', 'القسم', 'معيد'],
      ['1001', 'طالب أول', '10/01/2009', 'ذكر', '1AS7', 'لا'],
      ['1002', 'طالب ثاني', '11/02/2009', 'أنثى', '1AS7', 'لا'], // second occurrence of 1AS7
      ['2001', 'طالب ثالث', '05/03/2008', 'ذكر', '2AS5', 'نعم'],
    ]);

    const uploadRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', workbook, 'students.xlsx');
    expect(uploadRes.status).toBe(201);
    const fileId = uploadRes.body.id;

    // Check
    const checkRes = await agent
      .post('/api/imports/STUDENTS/check')
      .set('x-oriachad', '1')
      .send({ fileId });
    expect(checkRes.status).toBe(200);

    const missingIssues = checkRes.body.issues?.filter((i: { code: string }) => i.code === 'CLASS_MISSING') ?? [];
    expect(missingIssues).toHaveLength(2);
    const missingValues = missingIssues.map((i: { value: string }) => i.value);
    expect(missingValues).toContain('1AS7');
    expect(missingValues).toContain('2AS5');

    // classes table should still be completely empty
    const classesInDb = await t.db.select().from(classes);
    expect(classesInDb).toHaveLength(0);
  });

  it('commit creates students, classes and enrollments in one transaction; re-import creates no duplicates', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    const workbook = await makeXlsx([
      ['رقم التعريف', 'اللقب والاسم', 'تاريخ الميلاد', 'الجنس', 'القسم', 'معيد'],
      ['1001', 'بن علي محمد', '10/01/2009', 'ذكر', '1AS3', 'لا'],
      ['1002', 'قادري فاطمة', '14/02/2009', 'أنثى', '1AS3', 'نعم'],
    ]);

    const uploadRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', workbook, 'students.xlsx');
    const fileId = uploadRes.body.id;

    // First commit
    const commitRes = await agent
      .post('/api/imports/STUDENTS/commit')
      .set('x-oriachad', '1')
      .send({ fileId });
    expect(commitRes.status).toBe(200);
    expect(commitRes.body.committed).toBe(2);

    // Verify DB
    const studentRows = await t.db.select().from(students);
    expect(studentRows).toHaveLength(2);
    const classRows = await t.db.select().from(classes);
    expect(classRows).toHaveLength(1);
    expect(classRows[0]?.code).toBe('1AS3');
    const enrollmentRows = await t.db.select().from(enrollments);
    expect(enrollmentRows).toHaveLength(2);

    // Re-import the exact same file
    const commitAgain = await agent
      .post('/api/imports/STUDENTS/commit')
      .set('x-oriachad', '1')
      .send({ fileId });
    expect(commitAgain.status).toBe(200);

    // Verify no duplicates
    expect(await t.db.select().from(students)).toHaveLength(2);
    expect(await t.db.select().from(classes)).toHaveLength(1);
    expect(await t.db.select().from(enrollments)).toHaveLength(2);
  });

  it('removing a student keeps the row and sets leftOn; restore brings them back; restore of an active student answers 409', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    const [std] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'طالب مغادر',
        normalizedName: 'طالب مغادر',
        birthDate: '2008-05-10',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();

    // 1. Remove student
    const removeRes = await agent
      .post(`/api/students/${std?.id}/remove`)
      .set('x-oriachad', '1')
      .send({ kind: 'TRANSFERRED', leftOn: '2026-10-15' });
    expect(removeRes.status).toBe(200);

    const [removed] = await t.db.select().from(students).where(eq(students.id, std!.id));
    expect(removed?.status).toBe('TRANSFERRED');
    expect(removed?.leftOn).toBe('2026-10-15');

    // 2. Restore student
    const restoreRes = await agent
      .post(`/api/students/${std?.id}/restore`)
      .set('x-oriachad', '1')
      .send({});
    expect(restoreRes.status).toBe(200);

    const [restored] = await t.db.select().from(students).where(eq(students.id, std!.id));
    expect(restored?.status).toBe('ACTIVE');
    expect(restored?.leftOn).toBeNull();

    // 3. Restore already active student -> 409 STUDENT_ALREADY_ACTIVE
    const duplicateRestore = await agent
      .post(`/api/students/${std?.id}/restore`)
      .set('x-oriachad', '1')
      .send({});
    expect(duplicateRestore.status).toBe(409);
    expect(duplicateRestore.body.code).toBe('STUDENT_ALREADY_ACTIVE');
  });

  it('change-class moves the current-year enrollment only', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    const [classPast] = await t.db
      .insert(classes)
      .values({ adviserId: user.id, schoolYearId: pastId, code: '1AS1', levelId: LEVEL_ID['1AS']! })
      .returning();
    const [classCurrentA] = await t.db
      .insert(classes)
      .values({ adviserId: user.id, schoolYearId: currentId, code: '2AS1', levelId: LEVEL_ID['2AS']! })
      .returning();
    const [classCurrentB] = await t.db
      .insert(classes)
      .values({ adviserId: user.id, schoolYearId: currentId, code: '2AS2', levelId: LEVEL_ID['2AS']! })
      .returning();

    const [std] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'طالب متنقل',
        normalizedName: 'طالب متنقل',
        birthDate: '2008-01-01',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();

    // Past year enrollment
    await t.db.insert(enrollments).values({
      studentId: std!.id,
      schoolYearId: pastId,
      classId: classPast!.id,
      repeating: false,
    });

    // Current year enrollment in 2AS1
    await t.db.insert(enrollments).values({
      studentId: std!.id,
      schoolYearId: currentId,
      classId: classCurrentA!.id,
      repeating: false,
    });

    // Change class to 2AS2
    const changeRes = await agent
      .post(`/api/students/${std!.id}/change-class`)
      .set('x-oriachad', '1')
      .send({ classId: classCurrentB!.id });
    expect(changeRes.status).toBe(200);

    // Verify current year changed
    const [currentEnr] = await t.db
      .select()
      .from(enrollments)
      .where(eq(enrollments.schoolYearId, currentId));
    expect(currentEnr?.classId).toBe(classCurrentB!.id);

    // Verify past year unchanged
    const [pastEnr] = await t.db
      .select()
      .from(enrollments)
      .where(eq(enrollments.schoolYearId, pastId));
    expect(pastEnr?.classId).toBe(classPast!.id);
  });

  it('class headcount counts only active students', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    const [cls] = await t.db
      .insert(classes)
      .values({ adviserId: user.id, schoolYearId: currentId, code: '4AM1', levelId: LEVEL_ID['4AM']! })
      .returning();

    // 1 active boy
    const [std1] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'طالب 1',
        normalizedName: 'طالب 1',
        birthDate: '2010-01-01',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();
    await t.db.insert(enrollments).values({
      studentId: std1!.id,
      schoolYearId: currentId,
      classId: cls!.id,
      repeating: false,
    });

    // 1 active girl repeater
    const [std2] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'طالبة 2',
        normalizedName: 'طالبة 2',
        birthDate: '2010-02-02',
        sex: 'F',
        status: 'ACTIVE',
      })
      .returning();
    await t.db.insert(enrollments).values({
      studentId: std2!.id,
      schoolYearId: currentId,
      classId: cls!.id,
      repeating: true,
    });

    // 1 transferred student (should NOT be counted in headcount)
    const [std3] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'طالب محول',
        normalizedName: 'طالب محول',
        birthDate: '2010-03-03',
        sex: 'M',
        status: 'TRANSFERRED',
        leftOn: '2026-10-01',
      })
      .returning();
    await t.db.insert(enrollments).values({
      studentId: std3!.id,
      schoolYearId: currentId,
      classId: cls!.id,
      repeating: false,
    });

    const listRes = await agent.get('/api/classes').set('x-oriachad', '1');
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(1);
    const row = listRes.body[0];
    expect(row.code).toBe('4AM1');
    expect(row.headcount).toBe(2); // only std1 and std2
    expect(row.boys).toBe(1);
    expect(row.girls).toBe(1);
    expect(row.repeaters).toBe(1);
  });

  it('expectOwnerIsolation on GET /api/students/:id', async () => {
    const { user: userA, password: passA } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const { user: userB, password: passB } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });

    const agentB = await loginAgent(t, userB.email, passB);

    const [stdA] = await t.db
      .insert(students)
      .values({
        adviserId: userA.id,
        fullName: 'طالب المستشار أ',
        normalizedName: 'طالب المستشار أ',
        birthDate: '2008-01-01',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();

    // B requests A's student -> 404
    const res = await agentB.get(`/api/students/${stdA!.id}`).set('x-oriachad', '1');
    expect(res.status).toBe(404);
  });

  it('imports secondary students and creates classes with level and stream from Ministry export format', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    const workbook = await makeXlsx([
      ['رقم التعريف', 'اللقب', 'الاسم', 'الجنس', 'تاريخ الازدياد', 'السنة', 'الشعبة', 'القسم'],
      ['1000739280023200', 'قادري', 'فاطمة', 'أنثى', '2008-02-14', 'أولى', 'جدع مشترك آداب', '1'],
      ['1000839280164100', 'بن علي', 'محمد', 'ذكر', '2007-11-24', 'ثانية', 'علوم تجريبية', '2'],
    ]);

    const uploadRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', workbook, 'secondary_students.xlsx');
    const fileId = uploadRes.body.id;

    // Check
    const checkRes = await agent
      .post('/api/imports/STUDENTS/check')
      .set('x-oriachad', '1')
      .send({ fileId });
    expect(checkRes.status).toBe(200);
    expect(checkRes.body.canCommit).toBe(true);

    // Commit
    const commitRes = await agent
      .post('/api/imports/STUDENTS/commit')
      .set('x-oriachad', '1')
      .send({ fileId });
    expect(commitRes.status).toBe(200);
    expect(commitRes.body.committed).toBe(2);

    // Verify classes created in DB with secondary level and stream
    const classRows = await t.db.select().from(classes);
    expect(classRows).toHaveLength(2);

    const class1 = classRows.find((c) => c.code === '1AS-L1');
    expect(class1).toBeDefined();
    expect(class1?.levelId).toBe(LEVEL_ID['1AS']!);
    expect(class1?.specialtyId).toBe(STREAM_ID['L']!);

    const class2 = classRows.find((c) => c.code === '2AS-SE2');
    expect(class2).toBeDefined();
    expect(class2?.levelId).toBe(LEVEL_ID['2AS']!);
    expect(class2?.specialtyId).toBe(STREAM_ID['SE']!);
  });

  it('GET /api/students returns only students enrolled in the active school year', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    // Create a class in past year
    const [pastClass] = await t.db
      .insert(classes)
      .values({ adviserId: user.id, schoolYearId: pastId, code: '1AS1', levelId: LEVEL_ID['1AS']! })
      .returning();

    // Create student enrolled in past year ONLY
    const [std] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'طالب في السنة السابقة',
        normalizedName: 'طالب في السنة السابقة',
        birthDate: '2008-01-01',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();

    await t.db.insert(enrollments).values({
      studentId: std!.id,
      schoolYearId: pastId,
      classId: pastClass!.id,
      repeating: false,
    });

    // In current year (currentId), student is NOT yet enrolled:
    // List should return 0 items
    const listCurrent = await agent
      .get('/api/students')
      .set('x-oriachad', '1')
      .set('x-school-year', String(currentId));
    expect(listCurrent.status).toBe(200);
    expect(listCurrent.body.items).toHaveLength(0);
    expect(listCurrent.body.total).toBe(0);

    // In past year (pastId), student IS enrolled:
    const listPast = await agent
      .get('/api/students')
      .set('x-oriachad', '1')
      .set('x-school-year', String(pastId));
    expect(listPast.status).toBe(200);
    expect(listPast.body.items).toHaveLength(1);
    expect(listPast.body.total).toBe(1);
    expect(listPast.body.items[0]?.fullName).toBe('طالب في السنة السابقة');
  });

  it('POST /api/students creates a student and enrolls in active class', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    const [cls] = await t.db
      .insert(classes)
      .values({ adviserId: user.id, schoolYearId: currentId, code: '1AS1', levelId: LEVEL_ID['1AS']! })
      .returning();

    const payload = {
      fullName: 'يوسف بن زيان',
      birthDate: '2011-03-15',
      sex: 'M',
      classId: cls!.id,
      placeOfBirth: 'البياضة',
      schoolingSystem: 'HALF_BOARD',
      isFatherOrphan: true,
      tutorName: 'عمر بن زيان',
      tutorPhone: '0661234567',
      tutorEmail: '',
    };

    const res = await agent
      .post('/api/students')
      .set('x-oriachad', '1')
      .set('x-school-year', String(currentId))
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.fullName).toBe('يوسف بن زيان');
    expect(res.body.placeOfBirth).toBe('البياضة');
    expect(res.body.schoolingSystem).toBe('HALF_BOARD');
    expect(res.body.isFatherOrphan).toBe(true);
    expect(res.body.isOrphan).toBe(true);
    expect(res.body.classId).toBe(cls!.id);

    // Conflict on duplicate in same active year
    const conflictRes = await agent
      .post('/api/students')
      .set('x-oriachad', '1')
      .set('x-school-year', String(currentId))
      .send(payload);
    expect(conflictRes.status).toBe(409);
  });
});
