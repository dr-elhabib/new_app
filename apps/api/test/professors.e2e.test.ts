import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  classes,
  professorAssignments,
  professors,
  professorYears,
} from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { makeXlsx } from './support/make-xlsx';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';
import { LEVEL_ID } from './support/db';

describe('professors domain, assignments, free slots and import', () => {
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

  it('import creates professors, years and assignments; re-import updates instead of duplicating', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    // Create 2 classes in current year
    const [c1] = await t.db
      .insert(classes)
      .values({ adviserId: user.id, schoolYearId: currentId, code: '1AS1', levelId: LEVEL_ID['1AS']! })
      .returning();
    const [c2] = await t.db
      .insert(classes)
      .values({ adviserId: user.id, schoolYearId: currentId, code: '1AS2', levelId: LEVEL_ID['1AS']! })
      .returning();

    const workbook = await makeXlsx([
      ['اللقب والاسم', 'المادة', 'الهاتف', 'البريد الإلكتروني', 'الأقسام'],
      ['أحمد بن محمد', 'رياضيات', '0555123456', 'ahmed@school.dz', '1AS1 - 1AS2'],
      ['فاطمة الزهراء', 'علوم فيزيائية', '', '', '1AS1'],
    ]);

    const uploadRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', workbook, 'professors.xlsx');
    expect(uploadRes.status).toBe(201);
    const fileId = uploadRes.body.id;

    // Check
    const checkRes = await agent
      .post('/api/imports/PROFESSORS/check')
      .set('x-oriachad', '1')
      .send({ fileId });
    expect(checkRes.status).toBe(200);
    expect(checkRes.body.validRows).toBe(2);

    // Commit
    const commitRes = await agent
      .post('/api/imports/PROFESSORS/commit')
      .set('x-oriachad', '1')
      .send({ fileId });
    expect(commitRes.status).toBe(200);
    expect(commitRes.body.committed).toBe(2);

    // Verify DB
    const profRows = await t.db.select().from(professors);
    expect(profRows).toHaveLength(2);

    const yearRows = await t.db.select().from(professorYears);
    expect(yearRows).toHaveLength(2);

    const assignmentRows = await t.db.select().from(professorAssignments);
    expect(assignmentRows).toHaveLength(3); // 2 for Ahmed (1AS1, 1AS2) + 1 for Fatima (1AS1)

    // Re-commit exact same file
    const commitAgain = await agent
      .post('/api/imports/PROFESSORS/commit')
      .set('x-oriachad', '1')
      .send({ fileId });
    expect(commitAgain.status).toBe(200);

    // Still exactly 2 professors, 2 years, 3 assignments
    expect(await t.db.select().from(professors)).toHaveLength(2);
    expect(await t.db.select().from(professorYears)).toHaveLength(2);
    expect(await t.db.select().from(professorAssignments)).toHaveLength(3);
  });

  it('coordinator flag is per year and free slots saved on Sunday period 1-2', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    const [prof] = await t.db
      .insert(professors)
      .values({
        adviserId: user.id,
        fullName: 'منسق المادة',
        normalizedName: 'منسق المادة',
        subjectCode: 'MATH',
      })
      .returning();

    await t.db.insert(professorYears).values({
      professorId: prof!.id,
      schoolYearId: currentId,
      isActive: true,
      isCoordinator: false,
      freeSlots: [],
    });

    await t.db.insert(professorYears).values({
      professorId: prof!.id,
      schoolYearId: pastId,
      isActive: true,
      isCoordinator: false,
      freeSlots: [],
    });

    // 1. Patch coordinator and free slots in current year
    const patchRes = await agent
      .patch(`/api/professors/${prof!.id}`)
      .set('x-oriachad', '1')
      .send({
        isCoordinator: true,
        freeSlots: [
          { day: 0, period: 1 },
          { day: 0, period: 2 },
        ],
      });
    expect(patchRes.status).toBe(200);

    // 2. GET current year: isCoordinator is true, freeSlots present
    const getResCurrent = await agent.get(`/api/professors/${prof!.id}`).set('x-oriachad', '1');
    expect(getResCurrent.status).toBe(200);
    expect(getResCurrent.body.isCoordinator).toBe(true);
    expect(getResCurrent.body.freeSlots).toEqual([
      { day: 0, period: 1 },
      { day: 0, period: 2 },
    ]);

    // 3. GET past year: isCoordinator is false
    const getResPast = await agent
      .get(`/api/professors/${prof!.id}`)
      .set('x-oriachad', '1')
      .set('x-school-year', String(pastId));
    expect(getResPast.status).toBe(200);
    expect(getResPast.body.isCoordinator).toBe(false);
  });

  it('second professor of same subject on the same class answers 409 CONFLICT', async () => {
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

    const [profA] = await t.db
      .insert(professors)
      .values({
        adviserId: user.id,
        fullName: 'أستاذ أ',
        normalizedName: 'أستاذ أ',
        subjectCode: 'MATH',
      })
      .returning();

    const [profB] = await t.db
      .insert(professors)
      .values({
        adviserId: user.id,
        fullName: 'أستاذ ب',
        normalizedName: 'أستاذ ب',
        subjectCode: 'MATH',
      })
      .returning();

    await t.db.insert(professorYears).values([
      { professorId: profA!.id, schoolYearId: currentId, isActive: true },
      { professorId: profB!.id, schoolYearId: currentId, isActive: true },
    ]);

    // Prof A gets class 1AS1
    const assignARes = await agent
      .put(`/api/professors/${profA!.id}/assignments`)
      .set('x-oriachad', '1')
      .send({ classIds: [cls!.id] });
    expect(assignARes.status).toBe(200);

    // Prof B attempts to get class 1AS1 for MATH as well -> 409
    const assignBRes = await agent
      .put(`/api/professors/${profB!.id}/assignments`)
      .set('x-oriachad', '1')
      .send({ classIds: [cls!.id] });
    expect(assignBRes.status).toBe(409);
    expect(assignBRes.body.code).toBe('CONFLICT');
    expect(assignBRes.body.details?.classId).toBe(cls!.id);
  });

  it('expectOwnerIsolation on PATCH /api/professors/:id', async () => {
    const { user: userA } = await createUser(t.db, {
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

    const [profA] = await t.db
      .insert(professors)
      .values({
        adviserId: userA.id,
        fullName: 'أستاذ أ',
        normalizedName: 'أستاذ أ',
        subjectCode: 'MATH',
      })
      .returning();

    const patchRes = await agentB
      .patch(`/api/professors/${profA!.id}`)
      .set('x-oriachad', '1')
      .send({ fullName: 'تعديل مخترق' });
    expect(patchRes.status).toBe(404);
  });
});
