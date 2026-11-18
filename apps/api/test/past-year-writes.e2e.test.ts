import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { classes, interviews, professors } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';
import { LEVEL_ID } from './support/db';

/**
 * Past years are history only (decision 0.14): the only writes allowed there are the
 * grade import, grade matches and the previous-year professor import. Everything else
 * must refuse, both with the past year selected and by id with the current year selected.
 */
describe('past years are history only (review finding I1)', () => {
  let t: TestApp;
  let agent: Agent;
  let pastId: number;
  let pastClass: number;
  let pastInterview: number;
  let professor: number;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    const establishmentId = await createEstablishment(t.db);
    ({ pastId } = await createCurrentYear(t));
    const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId, schoolType: 'SECONDARY' });
    agent = await loginAgent(t, user.email, password);
    const [c] = await t.db.insert(classes).values({ adviserId: user.id, schoolYearId: pastId, code: '3AM1', levelId: LEVEL_ID['3AM']! }).returning();
    pastClass = c!.id;
    const [iv] = await t.db.insert(interviews).values({ adviserId: user.id, schoolYearId: pastId, number: 1, kind: 'INDIVIDUAL' }).returning();
    pastInterview = iv!.id;
    const [p] = await t.db
      .insert(professors)
      .values({ adviserId: user.id, fullName: 'أستاذ', normalizedName: 'استاذ', subjectCode: 'MATH' })
      .returning();
    professor = p!.id;
  });


  it('with the past year selected, interview, support and professor writes are refused', async () => {
    const create = await agent.post('/api/interviews').set('x-school-year', String(pastId)).send({});
    expect(create.status).toBe(403);
    expect(create.body.code).toBe('YEAR_READ_ONLY');
    expect((await agent.patch(`/api/interviews/${pastInterview}`).set('x-school-year', String(pastId)).send({ notes: 'x' })).status).toBe(403);
    expect((await agent.post(`/api/interviews/${pastInterview}/conduct`).set('x-school-year', String(pastId)).send({ outcome: 'CONTINUE' })).status).toBe(403);
    expect((await agent.post(`/api/interviews/${pastInterview}/cancel`).set('x-school-year', String(pastId))).status).toBe(403);
    expect((await agent.post('/api/supports').set('x-school-year', String(pastId)).send({ titleAr: 'دعم', bodyAr: 'نص' })).status).toBe(403);
    expect((await agent.patch(`/api/professors/${professor}`).set('x-school-year', String(pastId)).send({ phone: '0555' })).status).toBe(403);
  });

  it('by id with the current year selected, a past-year interview or class cannot be changed', async () => {
    expect((await agent.patch(`/api/interviews/${pastInterview}`).send({ notes: 'x' })).status).toBe(404);
    expect((await agent.post(`/api/interviews/${pastInterview}/conduct`).send({ outcome: 'CONTINUE' })).status).toBe(404);
    expect((await agent.post(`/api/interviews/${pastInterview}/cancel`)).status).toBe(404);
    expect((await agent.patch(`/api/classes/${pastClass}`).send({ breakSlots: [{ day: 0, period: 1 }] })).status).toBe(404);
    expect((await agent.post(`/api/classes/${pastClass}/archive`).send({})).status).toBe(404);
  });

  it('history can still be read', async () => {
    expect((await agent.get(`/api/interviews/${pastInterview}`)).status).toBe(200);
    expect((await agent.get('/api/interviews').set('x-school-year', String(pastId))).status).toBe(200);
    expect((await agent.get(`/api/classes/${pastClass}`)).status).toBe(200);
  });

  it('when canEditPastYears is true, past year writes are allowed', async () => {
    const establishmentId = await createEstablishment(t.db);
    const { user: permittedUser, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
      schoolType: 'SECONDARY',
      canEditPastYears: true,
    });
    const permittedAgent = await loginAgent(t, permittedUser.email, password);

    const [c] = await t.db
      .insert(classes)
      .values({ adviserId: permittedUser.id, schoolYearId: pastId, code: '2AS1', levelId: LEVEL_ID['2AS']! })
      .returning();
    const [iv] = await t.db
      .insert(interviews)
      .values({ adviserId: permittedUser.id, schoolYearId: pastId, number: 1, kind: 'INDIVIDUAL' })
      .returning();

    // Patch interview in past year succeeds
    const patchRes = await permittedAgent
      .patch(`/api/interviews/${iv!.id}`)
      .set('x-school-year', String(pastId))
      .send({ notes: 'تم التعديل بترخيص' });
    expect(patchRes.status).toBe(200);

    // Create interview in past year succeeds
    const createRes = await permittedAgent
      .post('/api/interviews')
      .set('x-school-year', String(pastId))
      .send({ kind: 'INDIVIDUAL' });
    expect(createRes.status).toBe(201);
  });
});
