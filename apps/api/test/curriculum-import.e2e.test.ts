import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { classes, enrollments, grades, students } from '../src/db/schema/index';
import { seedCurriculum } from '../src/db/seeds/curriculum';
import { createTestApp, type TestApp } from './support/app';
import { makeXlsx } from './support/make-xlsx';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';
import { LEVEL_ID } from './support/db';

describe('Curriculum-based grade import', () => {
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
    await seedCurriculum(t.db);
    establishmentId = await createEstablishment(t.db, 'متوسطة الاختبار', 'MIDDLE');
    const years = await createCurrentYear(t);
    currentId = years.currentId;
  });

  it('warns and skips a subject not in curriculum', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    // Create a 1AM class with a student
    const [cls] = await t.db
      .insert(classes)
      .values({
        adviserId: user.id,
        schoolYearId: currentId,
        code: '1AM1',
        levelId: LEVEL_ID['1AM']!,
      })
      .returning();

    const [st1] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'طالب أول',
        normalizedName: 'طالب اول',
        birthDate: '2012-01-01',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();

    await t.db.insert(enrollments).values({
      studentId: st1!.id,
      schoolYearId: currentId,
      classId: cls!.id,
    });

    // Import file has MATH (in curriculum) and PHIL (NOT in middle curriculum)
    const workbook = await makeXlsx([
      ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات', 'الفلسفة'],
      ['طالب أول', '2012-01-01', '15', '12'],
    ]);

    const uploadRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', workbook, 'grades-1am1.xlsx');
    expect(uploadRes.status).toBe(201);
    const fileId = uploadRes.body.id;

    // Check should report warning for PHIL
    const checkRes = await agent
      .post('/api/imports/GRADES/check')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '1AM1' } });
    expect(checkRes.status).toBe(200);
    expect(checkRes.body.issues).toContainEqual(
      expect.objectContaining({ code: 'SUBJECT_NOT_IN_CURRICULUM', value: 'PHIL' }),
    );
    // Should still be committable (warning, not error)
    expect(checkRes.body.canCommit).toBe(true);

    // Commit — PHIL should be skipped
    const commitRes = await agent
      .post('/api/imports/GRADES/commit')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '1AM1' } });
    expect(commitRes.status).toBe(200);

    // Verify only MATH grade was saved, not PHIL
    const allGrades = await t.db.select().from(grades);
    const philGrades = allGrades.filter((g) => g.subjectCode === 'PHIL');
    const mathGrades = allGrades.filter((g) => g.subjectCode === 'MATH');
    expect(philGrades).toHaveLength(0);
    expect(mathGrades).toHaveLength(1);
  });
});
