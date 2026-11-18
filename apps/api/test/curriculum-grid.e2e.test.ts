import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { classes, enrollments, students } from '../src/db/schema/index';
import { seedCurriculum } from '../src/db/seeds/curriculum';
import { GradesService } from '../src/grades/grades.service';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser } from './support/users';
import { LEVEL_ID, STREAM_ID } from './support/db';

describe('Curriculum-based grade grid', () => {
  let t: TestApp;
  let gradesService: GradesService;
  let establishmentId: number;
  let currentId: number;

  beforeAll(async () => {
    t = await createTestApp();
    gradesService = t.app.get(GradesService);
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    await seedCurriculum(t.db);
    establishmentId = await createEstablishment(t.db);
    const years = await createCurrentYear(t);
    currentId = years.currentId;
  });

  it('returns only curriculum subjects for a 2AS-SE class grid', async () => {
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
        code: '2AS-SE1',
        levelId: LEVEL_ID['2AS']!,
        specialtyId: STREAM_ID['SE']!,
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

    const scope = { adviserId: user.id, yearId: currentId, readOnly: false };
    const grid = await gradesService.getGrid(scope, cls!.id, 'T1');
    const codes = grid.subjects.map((s) => s.code);
    expect(codes).toContain('SVT');
    expect(codes).toContain('MATH');
    expect(codes).not.toContain('ECO');
    expect(codes).not.toContain('CIV');
    // Check coefficient is present
    const svt = grid.subjects.find((s) => s.code === 'SVT');
    expect(svt?.coefficient).toBe(5);
  });
});
