import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { classes, enrollments, grades, professors, professorAssignments, students } from '../src/db/schema/index';
import { seedCurriculum } from '../src/db/seeds/curriculum';
import { LockService } from '../src/grades/lock.service';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser } from './support/users';
import { LEVEL_ID } from './support/db';

describe('Curriculum-based completeness', () => {
  let t: TestApp;
  let lockService: LockService;
  let establishmentId: number;
  let currentId: number;

  beforeAll(async () => {
    t = await createTestApp();
    lockService = t.app.get(LockService);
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

  it('uses curriculum subjects for expected list when curriculum is available', async () => {
    const { user } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });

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

    // Only assign and grade MATH — completeness should still show all 14 curriculum subjects
    const [prof] = await t.db
      .insert(professors)
      .values({
        adviserId: user.id,
        fullName: 'أستاذ الرياضيات',
        normalizedName: 'استاذ الرياضيات',
        subjectCode: 'MATH',
      })
      .returning();

    await t.db.insert(professorAssignments).values({
      professorId: prof!.id,
      classId: cls!.id,
      subjectCode: 'MATH',
      schoolYearId: currentId,
    });

    await t.db.insert(grades).values({
      adviserId: user.id,
      schoolYearId: currentId,
      term: 'T1',
      studentId: st1!.id,
      classId: cls!.id,
      subjectCode: 'MATH',
      mark: '15.00',
      isAbsent: false,
    });

    const scope = { adviserId: user.id, yearId: currentId, readOnly: false };
    const result = await lockService.getCompleteness(scope, 'T1');

    expect(result.classes).toHaveLength(1);
    // 1AM has 14 subjects in curriculum (including TAM)
    // TAM is optional so subjectsTotal excludes it = 13
    expect(result.classes[0]!.subjectsTotal).toBe(13);
    // Only MATH has grades, so 12 subjects are missing (excluding TAM)
    expect(result.classes[0]!.missingSubjects).not.toContain('TAM');
  });

  it('falls back to assignments when curriculum is empty (secondary without stream)', async () => {
    const secEstId = await createEstablishment(t.db);
    const { user } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId: secEstId,
    });

    const [cls] = await t.db
      .insert(classes)
      .values({
        adviserId: user.id,
        schoolYearId: currentId,
        code: '1AS1',
        levelId: LEVEL_ID['1AS']!,
      })
      .returning();

    const [st1] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'طالب',
        normalizedName: 'طالب',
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

    const [prof] = await t.db
      .insert(professors)
      .values({
        adviserId: user.id,
        fullName: 'أستاذ',
        normalizedName: 'استاذ',
        subjectCode: 'MATH',
      })
      .returning();

    await t.db.insert(professorAssignments).values({
      professorId: prof!.id,
      classId: cls!.id,
      subjectCode: 'MATH',
      schoolYearId: currentId,
    });

    const scope = { adviserId: user.id, yearId: currentId, readOnly: false };
    const result = await lockService.getCompleteness(scope, 'T1');

    // 1AS with no stream → curriculum returns empty → falls back to assignments
    expect(result.classes[0]!.subjectsTotal).toBe(1);
  });
});
