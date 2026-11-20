import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { classes, enrollments, grades, students } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { LEVEL_ID } from './support/db';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('Analysis cards snapshot', () => {
  let t: TestApp;
  let agent: Agent;
  let pastId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    const establishmentId = await createEstablishment(t.db);
    let currentId: number;
    ({ currentId, pastId } = await createCurrentYear(t));
    const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId, schoolType: 'MIDDLE' });
    agent = await loginAgent(t, user.email, password);
    const [c] = await t.db
      .insert(classes)
      .values({ adviserId: user.id, schoolYearId: currentId, code: '4AM1', levelId: LEVEL_ID['4AM']! })
      .returning();
    const classId = c!.id;
    for (let i = 0; i < 3; i++) {
      const [s] = await t.db
        .insert(students)
        .values({ adviserId: user.id, fullName: `تلميذ ${i}`, normalizedName: `تلميذ ${i}`, birthDate: '2011-04-01', sex: 'M', status: 'ACTIVE' })
        .returning();
      await t.db.insert(enrollments).values({ studentId: s!.id, classId, schoolYearId: currentId });
      await t.db.insert(grades).values(
        ['MATH', 'AR'].map((subjectCode, si) => ({
          adviserId: user.id,
          schoolYearId: currentId,
          term: 'T1',
          studentId: s!.id,
          classId,
          subjectCode,
          mark: String(8 + i * 3 + si),
        })),
      );
    }
  });

  it('is empty before compute, then compute stores a snapshot that GET returns', async () => {
    const before = await agent.get('/api/analyses/cards');
    expect(before.status).toBe(200);
    expect(before.body).toEqual({ computedAt: null, dataset: null });

    const computed = await agent.post('/api/analyses/cards/compute');
    expect(computed.status).toBeLessThan(300);
    expect(computed.body.computedAt).toBeTruthy();
    const json = JSON.stringify(computed.body.dataset);
    expect(json).toContain('رابعة متوسط 1');
    expect(json).toContain('GRADES');

    const after = await agent.get('/api/analyses/cards');
    expect(after.body.computedAt).toBe(computed.body.computedAt);
    expect(after.body.dataset).toEqual(computed.body.dataset);

    // recompute overwrites (one row per adviser+year)
    const again = await agent.post('/api/analyses/cards/compute');
    expect(again.status).toBeLessThan(300);
    expect((await agent.get('/api/analyses/cards')).body.computedAt).toBe(again.body.computedAt);
  });

  it('refuses compute for a past year but still reads', async () => {
    await agent.post('/api/analyses/cards/compute');
    const past = await agent.post('/api/analyses/cards/compute').set('x-school-year', String(pastId));
    expect(past.status).toBe(403);
    expect(past.body.code).toBe('YEAR_READ_ONLY');
    const read = await agent.get('/api/analyses/cards').set('x-school-year', String(pastId));
    expect(read.status).toBe(200);
    expect(read.body).toEqual({ computedAt: null, dataset: null });
  });
});
