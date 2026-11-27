import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  classes,
  enrollments,
  professors,
  professorYears,
  students,
} from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { LEVEL_ID } from './support/db';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('statistics endpoints', () => {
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

  it('returns zeroed/empty statistics for a new adviser and isolates from other advisers', async () => {
    const a = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId });
    const b = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId });

    // Seed data for adviser A
    const [clsA] = await t.db
      .insert(classes)
      .values({ adviserId: a.user.id, schoolYearId: currentId, code: '1AS1', levelId: LEVEL_ID['1AS']! })
      .returning();

    const [stOrphan, stDisease, stBreak] = await t.db
      .insert(students)
      .values([
        {
          adviserId: a.user.id,
          fullName: 'أحمد يتيم',
          normalizedName: 'احمد يتيم',
          birthDate: '2009-01-01',
          sex: 'M',
          isFatherOrphan: true,
          isNeedy: true,
          status: 'ACTIVE',
        },
        {
          adviserId: a.user.id,
          fullName: 'سارة مريضة',
          normalizedName: 'سارة مريضة',
          birthDate: '2009-02-02',
          sex: 'F',
          hasChronicDisease: true,
          healthNotes: 'الربو',
          status: 'ACTIVE',
        },
        {
          adviserId: a.user.id,
          fullName: 'عمر محول',
          normalizedName: 'عمر محول',
          birthDate: '2009-03-03',
          sex: 'M',
          status: 'TRANSFERRED',
          leftOn: '2026-10-15',
        },
      ])
      .returning();

    await t.db.insert(enrollments).values([
      { studentId: stOrphan!.id, schoolYearId: currentId, classId: clsA!.id, repeating: false },
      { studentId: stDisease!.id, schoolYearId: currentId, classId: clsA!.id, repeating: true },
      { studentId: stBreak!.id, schoolYearId: currentId, classId: clsA!.id, repeating: false },
    ]);

    const [prof1] = await t.db
      .insert(professors)
      .values({
        adviserId: a.user.id,
        fullName: 'الأستاذ منسق',
        normalizedName: 'الاستاذ منسق',
        subjectCode: 'MATH',
      })
      .returning();

    await t.db.insert(professorYears).values({
      professorId: prof1!.id,
      schoolYearId: currentId,
      isActive: true,
      isCoordinator: true,
      freeSlots: [{ day: 0, period: 2 }],
    });

    const agentA = await loginAgent(t, a.user.email, a.password);
    const agentB = await loginAgent(t, b.user.email, b.password);

    const genA = await agentA.get('/api/statistics/general');
    expect(genA.status).toBe(200);
    expect(genA.body).toMatchObject({
      classesCount: 1,
      activeStudentsCount: 2,
      maleStudentsCount: 1,
      femaleStudentsCount: 1,
      transferredStudentsCount: 1,
      professorsCount: 1,
      coordinatorsCount: 1,
    });

    const mainsA = await agentA.get('/api/statistics/students/mains');
    expect(mainsA.status).toBe(200);
    expect(mainsA.body.totals).toEqual({ total: 2, male: 1, female: 1, repeaters: 1 });

    const orphansA = await agentA.get('/api/statistics/students/orphans');
    expect(orphansA.status).toBe(200);
    expect(orphansA.body.total).toBe(1);
    expect(orphansA.body.items[0].detailAr).toContain('يتيم الأب');

    const diseasesA = await agentA.get('/api/statistics/students/diseases');
    expect(diseasesA.status).toBe(200);
    expect(diseasesA.body.total).toBe(1);
    expect(diseasesA.body.items[0].detailAr).toBe('الربو');

    const needsA = await agentA.get('/api/statistics/students/needs');
    expect(needsA.status).toBe(200);
    expect(needsA.body.total).toBe(1);

    const breaksA = await agentA.get('/api/statistics/students/breaks');
    expect(breaksA.status).toBe(200);
    expect(breaksA.body.total).toBe(1);

    const profMainsA = await agentA.get('/api/statistics/professors/mains');
    expect(profMainsA.status).toBe(200);
    expect(profMainsA.body.total).toBe(1);

    const profBreaksA = await agentA.get('/api/statistics/professors/breaks');
    expect(profBreaksA.status).toBe(200);
    expect(profBreaksA.body.total).toBe(1);

    const profCoordsA = await agentA.get('/api/statistics/professors/coordinators');
    expect(profCoordsA.status).toBe(200);
    expect(profCoordsA.body.total).toBe(1);

    // Tenant isolation: adviser B sees zero counts
    const genB = await agentB.get('/api/statistics/general');
    expect(genB.status).toBe(200);
    expect(genB.body.activeStudentsCount).toBe(0);
    expect(genB.body.professorsCount).toBe(0);
  });
});
