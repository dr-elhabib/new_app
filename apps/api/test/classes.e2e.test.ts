import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { classes, enrollments, students } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';
import { LEVEL_ID } from './support/db';

describe('classes domain, break slots and calendar', () => {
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

  it('break slots are saved and returned', async () => {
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

    // Patch break slots
    const patchRes = await agent
      .patch(`/api/classes/${cls!.id}`)
      .set('x-oriachad', '1')
      .send({
        breakSlots: [
          { day: 0, period: 1 },
          { day: 1, period: 4 },
        ],
      });
    expect(patchRes.status).toBe(200);

    // Get class detail
    const getRes = await agent.get(`/api/classes/${cls!.id}`).set('x-oriachad', '1');
    expect(getRes.status).toBe(200);
    expect(getRes.body.breakSlots).toEqual([
      { day: 0, period: 1 },
      { day: 1, period: 4 },
    ]);
    expect(getRes.body.professors).toEqual([]);
    expect(getRes.body.headTeacher).toBeNull();
  });

  it('duplicate slot rejected', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    const [cls] = await t.db
      .insert(classes)
      .values({ adviserId: user.id, schoolYearId: currentId, code: '1AS2', levelId: LEVEL_ID['1AS']! })
      .returning();

    const patchRes = await agent
      .patch(`/api/classes/${cls!.id}`)
      .set('x-oriachad', '1')
      .send({
        breakSlots: [
          { day: 2, period: 3 },
          { day: 2, period: 3 }, // duplicate
        ],
      });
    expect(patchRes.status).toBe(400);
    expect(patchRes.body.code).toBe('VALIDATION');
  });

  it('archiving a class with students answers 409 CLASS_HAS_STUDENTS', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    const [cls] = await t.db
      .insert(classes)
      .values({ adviserId: user.id, schoolYearId: currentId, code: '1AS3', levelId: LEVEL_ID['1AS']! })
      .returning();

    const [std] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'طالب في قسم',
        normalizedName: 'طالب في قسم',
        birthDate: '2008-01-01',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();

    await t.db.insert(enrollments).values({
      studentId: std!.id,
      schoolYearId: currentId,
      classId: cls!.id,
      repeating: false,
    });

    const archiveRes = await agent
      .post(`/api/classes/${cls!.id}/archive`)
      .set('x-oriachad', '1')
      .send({});
    expect(archiveRes.status).toBe(409);
    expect(archiveRes.body.code).toBe('CLASS_HAS_STUDENTS');
  });

  it('archive with moveStudentsTo moves then archives', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    const [clsA] = await t.db
      .insert(classes)
      .values({ adviserId: user.id, schoolYearId: currentId, code: '2AS1', levelId: LEVEL_ID['2AS']! })
      .returning();

    const [clsB] = await t.db
      .insert(classes)
      .values({ adviserId: user.id, schoolYearId: currentId, code: '2AS2', levelId: LEVEL_ID['2AS']! })
      .returning();

    const [std] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'طالب سيتم نقله',
        normalizedName: 'طالب سيتم نقله',
        birthDate: '2008-01-01',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();

    await t.db.insert(enrollments).values({
      studentId: std!.id,
      schoolYearId: currentId,
      classId: clsA!.id,
      repeating: false,
    });

    const archiveRes = await agent
      .post(`/api/classes/${clsA!.id}/archive`)
      .set('x-oriachad', '1')
      .send({ moveStudentsTo: clsB!.id });
    expect(archiveRes.status).toBe(200);

    // Verify student is moved to clsB
    const [enr] = await t.db
      .select()
      .from(enrollments)
      .where(eq(enrollments.studentId, std!.id));
    expect(enr?.classId).toBe(clsB!.id);

    // Verify clsA is archived
    const [archivedCls] = await t.db.select().from(classes).where(eq(classes.id, clsA!.id));
    expect(archivedCls?.archivedAt).not.toBeNull();

    // Verify GET /api/classes lists only clsB
    const listRes = await agent.get('/api/classes').set('x-oriachad', '1');
    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0]?.code).toBe('2AS2');
  });

  it('owner isolation on PATCH /api/classes/:id', async () => {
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

    const [clsA] = await t.db
      .insert(classes)
      .values({ adviserId: userA.id, schoolYearId: currentId, code: '3AS1', levelId: LEVEL_ID['3AS']! })
      .returning();

    const patchRes = await agentB
      .patch(`/api/classes/${clsA!.id}`)
      .set('x-oriachad', '1')
      .send({ breakSlots: [] });
    expect(patchRes.status).toBe(404);
  });
});
