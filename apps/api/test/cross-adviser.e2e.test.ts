import { and, eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  classes,
  enrollments,
  grades,
  guidanceGroups,
  interviews,
  students,
} from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';
import { LEVEL_ID } from './support/db';

/**
 * Owner isolation for ids that arrive in a request BODY or query (the row being
 * addressed is covered elsewhere): adviser A must never be able to touch or read
 * adviser B's students, classes or groups by naming their ids.
 */
describe('foreign ids in request bodies (review finding C1)', () => {
  let t: TestApp;
  let yearId: number;
  let a: Agent;
  let aId: number;
  let b: Agent;
  let bStudent: number;
  let bClass: number;
  let bGroup: number;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    const establishmentId = await createEstablishment(t.db);
    yearId = (await createCurrentYear(t)).currentId;
    const mk = async () => {
      const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId, schoolType: 'SECONDARY' });
      return { id: user.id, agent: await loginAgent(t, user.email, password) };
    };
    const adviserA = await mk();
    const adviserB = await mk();
    a = adviserA.agent;
    aId = adviserA.id;
    b = adviserB.agent;

    const [cls] = await t.db.insert(classes).values({ adviserId: adviserB.id, schoolYearId: yearId, code: '1AS9', levelId: LEVEL_ID['1AS']! }).returning();
    bClass = cls!.id;
    const [st] = await t.db
      .insert(students)
      .values({ adviserId: adviserB.id, fullName: 'تلميذ سرّي', normalizedName: 'تلميذ سري', birthDate: '2008-01-01', sex: 'M', status: 'ACTIVE' })
      .returning();
    bStudent = st!.id;
    await t.db.insert(enrollments).values({ studentId: bStudent, classId: bClass, schoolYearId: yearId });
    await t.db.insert(grades).values({ adviserId: adviserB.id, schoolYearId: yearId, term: 'T1', studentId: bStudent, classId: bClass, subjectCode: 'MATH', mark: '15' });
    const [g] = await t.db.insert(guidanceGroups).values({ adviserId: adviserB.id, schoolYearId: yearId, nameAr: 'فوج ب', source: 'LIST' }).returning();
    bGroup = g!.id;
  });

  const bMark = async () =>
    (await t.db.select().from(grades).where(and(eq(grades.studentId, bStudent), eq(grades.subjectCode, 'MATH'))))[0]!.mark;

  it("PUT /grades/batch cannot overwrite another adviser's mark", async () => {
    const res = await a.put('/api/grades/batch').send({ term: 'T1', changes: [{ studentId: bStudent, subjectCode: 'MATH', mark: 2, isAbsent: false }] });
    expect(res.status).toBe(404);
    expect(await bMark()).toBe('15.00');
  });

  it("POST /grades/matches refuses another adviser's student", async () => {
    const res = await a.post('/api/grades/matches').send({ items: [{ rawName: 'اسم', birthDate: '2008-01-01', studentId: bStudent }] });
    expect(res.status).toBe(404);
  });

  it("GET /grades?classId= does not list another adviser's class", async () => {
    const res = await a.get(`/api/grades?classId=${bClass}&term=T1`);
    expect(res.status).toBe(404);
    expect(JSON.stringify(res.body)).not.toContain('تلميذ سرّي');
  });

  it("POST /interviews refuses another adviser's student and group", async () => {
    expect((await a.post('/api/interviews').send({ studentId: bStudent })).status).toBe(404);
    expect((await a.post('/api/interviews').send({ kind: 'GROUP', groupId: bGroup })).status).toBe(404);
    expect((await a.post('/api/interviews').send({ kind: 'GROUP', studentIds: [bStudent] })).status).toBe(404);
    expect(await t.db.select().from(interviews).where(eq(interviews.adviserId, aId))).toEqual([]);
  });

  it("conduct attendance cannot name another adviser's student", async () => {
    const own = await a.post('/api/interviews').send({ kind: 'GROUP', studentIds: [] });
    expect(own.status).toBe(201);
    const res = await a
      .post(`/api/interviews/${own.body.id}/conduct`)
      .send({ outcome: 'CONTINUE', attendance: [{ studentId: bStudent, present: true }] });
    expect(res.status).toBe(404);
    const detail = await a.get(`/api/interviews/${own.body.id}`);
    expect(JSON.stringify(detail.body)).not.toContain('تلميذ سرّي');
  });

  it("program items and week slots refuse another adviser's class", async () => {
    const item = await a
      .post('/api/program/year/items')
      .send({ titleAr: 'نشاط', plannedStart: '2026-01-05', plannedEnd: '2026-01-06', classIds: [bClass] });
    expect(item.status).toBe(404);
    const slot = await a.put('/api/program/week/3/slots/0/1').send({ titleAr: 'حصة', classId: bClass });
    expect(slot.status).toBe(404);
  });

  it("B's own requests with B's ids still work", async () => {
    expect((await b.put('/api/grades/batch').send({ term: 'T1', changes: [{ studentId: bStudent, subjectCode: 'MATH', mark: 16, isAbsent: false }] })).status).toBe(200);
    expect((await b.post('/api/interviews').send({ studentId: bStudent })).status).toBe(201);
    expect((await b.get(`/api/grades?classId=${bClass}&term=T1`)).status).toBe(200);
  });
});
