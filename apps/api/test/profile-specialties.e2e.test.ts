import type {
  AdviserSpecialtiesSaveResult,
  AdviserSpecialtiesView,
  ClassRow,
} from '@oriachad/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { adviserSpecialties, classes } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { SPECIALTY_ID } from './support/db';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

type Agent = Awaited<ReturnType<typeof loginAgent>>;

describe('adviser offered specialties (GET/PUT /api/profile/specialties)', () => {
  let t: TestApp;
  let establishmentId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);
    await createCurrentYear(t);
  });

  async function secondaryAdviser() {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
      schoolType: 'SECONDARY',
    });
    return { user, agent: await loginAgent(t, user.email, password) };
  }

  async function save(agent: Agent, specialtyIds: number[]) {
    return agent
      .put('/api/profile/specialties')
      .set('x-oriachad', '1')
      .send({ specialtyIds });
  }

  async function createClass(agent: Agent, code: string): Promise<void> {
    const res = await agent.post('/api/classes').set('x-oriachad', '1').send({ code });
    expect(res.status).toBe(201);
  }

  async function classByCode(agent: Agent, code: string): Promise<ClassRow> {
    const res = await agent.get('/api/classes').set('x-oriachad', '1');
    expect(res.status).toBe(200);
    const row = (res.body as ClassRow[]).find((c) => c.code === code);
    expect(row).toBeDefined();
    return row!;
  }

  it('saves the offer and returns it on GET', async () => {
    const { agent } = await secondaryAdviser();

    const putRes = await save(agent, [SPECIALTY_ID['ENG_ELEC']!]);
    expect(putRes.status).toBe(200);
    expect((putRes.body as AdviserSpecialtiesSaveResult).offered).toEqual([
      SPECIALTY_ID['ENG_ELEC'],
    ]);

    const getRes = await agent.get('/api/profile/specialties').set('x-oriachad', '1');
    expect(getRes.status).toBe(200);
    expect(getRes.body as AdviserSpecialtiesView).toEqual({ offered: [SPECIALTY_ID['ENG_ELEC']] });
  });

  it("adviser B does not see adviser A's offer", async () => {
    const a = await secondaryAdviser();
    const b = await secondaryAdviser();
    expect((await save(a.agent, [SPECIALTY_ID['ENG_ELEC']!])).status).toBe(200);

    const getRes = await b.agent.get('/api/profile/specialties').set('x-oriachad', '1');
    expect(getRes.status).toBe(200);
    expect(getRes.body as AdviserSpecialtiesView).toEqual({ offered: [] });
  });

  it('rejects a middle-school adviser with VALIDATION and stores nothing', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
      schoolType: 'MIDDLE',
    });
    const agent = await loginAgent(t, user.email, password);

    const res = await save(agent, [SPECIALTY_ID['ENG_ELEC']!]);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');

    const rows = await t.db
      .select()
      .from(adviserSpecialties)
      .where(eq(adviserSpecialties.adviserId, user.id));
    expect(rows).toHaveLength(0);
  });

  it('rejects an unknown specialty id with VALIDATION', async () => {
    const { agent } = await secondaryAdviser();
    const res = await save(agent, [999999]);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
  });

  it('fills the single offered specialty, keeps it after un-ticking, and fills nothing with two offers', async () => {
    const { agent } = await secondaryAdviser();
    await createClass(agent, '2AS-TM1');
    expect((await classByCode(agent, '2AS-TM1')).specialtyId).toBeNull();

    const first = await save(agent, [SPECIALTY_ID['ENG_ELEC']!]);
    expect(first.status).toBe(200);
    expect((first.body as AdviserSpecialtiesSaveResult).filledClasses).toBe(1);
    expect((await classByCode(agent, '2AS-TM1')).specialtyId).toBe(SPECIALTY_ID['ENG_ELEC']);

    // Review Focus 3: un-ticking a specialty that classes use keeps it on the class.
    const cleared = await save(agent, []);
    expect(cleared.status).toBe(200);
    expect((cleared.body as AdviserSpecialtiesSaveResult).offered).toEqual([]);
    expect((await classByCode(agent, '2AS-TM1')).specialtyId).toBe(SPECIALTY_ID['ENG_ELEC']);

    await createClass(agent, '2AS-TM3');
    const two = await save(agent, [SPECIALTY_ID['ENG_ELEC']!, SPECIALTY_ID['ENG_CIV']!]);
    expect(two.status).toBe(200);
    expect((two.body as AdviserSpecialtiesSaveResult).filledClasses).toBe(0);
    expect((await classByCode(agent, '2AS-TM3')).specialtyId).toBeNull();
  });

  it('promotes a pending specialty once it is offered', async () => {
    const { agent } = await secondaryAdviser();
    await createClass(agent, '2AS-TM2');
    const pending = await classByCode(agent, '2AS-TM2');
    await t.db
      .update(classes)
      .set({ pendingSpecialtyId: SPECIALTY_ID['ENG_CIV']! })
      .where(eq(classes.id, pending.id));

    const res = await save(agent, [SPECIALTY_ID['ENG_ELEC']!, SPECIALTY_ID['ENG_CIV']!]);
    expect(res.status).toBe(200);
    expect((res.body as AdviserSpecialtiesSaveResult).filledClasses).toBe(1);

    const after = await classByCode(agent, '2AS-TM2');
    expect(after.specialtyId).toBe(SPECIALTY_ID['ENG_CIV']);
    expect(after.pendingSpecialty).toBeNull();
  });
});
