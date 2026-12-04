import type { AdminOrientationOptionView } from '@oriachad/shared';
import { eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { desires, orientationOptions, streamProfiles } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { SPECIALTY_ID, STREAM_ID } from './support/db';
import { seedGoldenStudents } from './support/golden';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

/** The admin catalogue of orientation options (spec §6): add, edit, delete. */
describe('admin orientation options', () => {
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
    establishmentId = await createEstablishment(t.db, 'متوسطة الاختبار', 'MIDDLE');
    await createCurrentYear(t);
  });

  async function as(role: 'ADMIN' | 'ADVISER'): Promise<Agent> {
    const { user, password } = await createUser(t.db, { role, status: 'ACTIVE', establishmentId });
    return loginAgent(t, user.email, password);
  }

  const st4am = {
    levelCode: '4AM',
    sourceStreamCode: null,
    type: 'STREAM',
    targetStreamId: STREAM_ID['ST']!,
    targetSpecialtyId: null,
    nameAr: 'جذع مشترك علوم وتكنولوجيا',
    orderIndex: 1,
  };
  const create = (agent: Agent, body: object) => agent.post('/api/admin/orientation/options').set('x-oriachad', '1').send(body);

  it('adds an option that the list then shows', async () => {
    const admin = await as('ADMIN');
    const res = await create(admin, st4am);
    expect(res.status).toBe(201);
    expect(res.body as AdminOrientationOptionView).toMatchObject({
      levelCode: '4AM',
      type: 'STREAM',
      targetStreamCode: 'ST',
      nameAr: 'جذع مشترك علوم وتكنولوجيا',
      profile: null,
    });
    const list = await admin.get('/api/admin/orientation/options');
    expect((list.body as AdminOrientationOptionView[]).map((o) => o.nameAr)).toEqual(['جذع مشترك علوم وتكنولوجيا']);
  });

  it('adds a vocational option without a target', async () => {
    const admin = await as('ADMIN');
    const res = await create(admin, { ...st4am, type: 'VOCATIONAL_TRAINING', targetStreamId: null, nameAr: 'التكوين المهني' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ type: 'VOCATIONAL_TRAINING', targetStreamId: null });
  });

  it('wants a specialty for a stream that has specialties, of that stream only', async () => {
    const admin = await as('ADMIN');
    const tm = { ...st4am, levelCode: '1AS', sourceStreamCode: 'ST', targetStreamId: STREAM_ID['TM']!, nameAr: 'هندسة كهربائية' };
    expect((await create(admin, tm)).status).toBe(400);
    expect((await create(admin, { ...tm, targetSpecialtyId: SPECIALTY_ID['LE_DE']! })).status).toBe(400);
    const ok = await create(admin, { ...tm, targetSpecialtyId: SPECIALTY_ID['ENG_ELEC']! });
    expect(ok.status).toBe(201);
    expect(ok.body).toMatchObject({ targetStreamCode: 'TM', targetSpecialtyCode: 'ENG_ELEC' });
  });

  it('refuses an unknown source stream and a repeated option', async () => {
    const admin = await as('ADMIN');
    expect((await create(admin, { ...st4am, levelCode: '1AS', sourceStreamCode: 'XX' })).status).toBe(400);
    expect((await create(admin, st4am)).status).toBe(201);
    expect((await create(admin, { ...st4am, nameAr: 'اسم آخر' })).status).toBe(409);
    expect((await create(admin, { ...st4am, targetStreamId: STREAM_ID['L']! })).status).toBe(409);
  });

  it('edits an option and drops its profile when it stops being a stream', async () => {
    const admin = await as('ADMIN');
    const id = (await create(admin, st4am)).body.id as number;
    await t.db.insert(streamProfiles).values({ optionId: id, defaultThreshold: '10' });
    const res = await admin
      .put(`/api/admin/orientation/options/${id}`)
      .set('x-oriachad', '1')
      .send({ ...st4am, type: 'VOCATIONAL_EDUCATION', targetStreamId: null, nameAr: 'التعليم المهني' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ type: 'VOCATIONAL_EDUCATION', nameAr: 'التعليم المهني', profile: null });
    expect(await t.db.select().from(streamProfiles).where(eq(streamProfiles.optionId, id))).toHaveLength(0);
  });

  it('keeps an option students wished for: only its name and order may change, and it cannot be deleted', async () => {
    const admin = await as('ADMIN');
    const id = (await create(admin, st4am)).body.id as number;

    const adviser = await as('ADVISER');
    await seedGoldenStudents(t, adviser);
    const classes = (await adviser.get('/api/classes').set('x-oriachad', '1')).body as Array<{ id: number; code: string }>;
    const classId = classes.find((c) => c.code === '4AM1')!.id;
    const grid = await adviser.get(`/api/orientation/desires?classId=${classId}`).set('x-oriachad', '1');
    const studentId = grid.body.students[0].studentId as number;
    const saved = await adviser
      .put(`/api/orientation/desires/class/${classId}`)
      .set('x-oriachad', '1')
      .send({ items: [{ studentId, wishes: [{ rank: 1, optionId: id }] }] });
    expect(saved.status).toBe(200);
    expect(await t.db.select().from(desires)).toHaveLength(1);

    const put = (body: object) => admin.put(`/api/admin/orientation/options/${id}`).set('x-oriachad', '1').send(body);
    expect((await put({ ...st4am, targetStreamId: STREAM_ID['L']! })).status).toBe(409);
    expect((await put({ ...st4am, nameAr: 'ج م علوم وتكنولوجيا', orderIndex: 5 })).status).toBe(200);
    expect((await admin.delete(`/api/admin/orientation/options/${id}`).set('x-oriachad', '1')).status).toBe(409);
  });

  it('deletes an unused option, and only an admin may', async () => {
    const admin = await as('ADMIN');
    const id = (await create(admin, st4am)).body.id as number;
    const adviser = await as('ADVISER');
    expect((await create(adviser, { ...st4am, nameAr: 'آخر' })).status).toBe(403);
    expect((await adviser.delete(`/api/admin/orientation/options/${id}`).set('x-oriachad', '1')).status).toBe(403);
    expect((await admin.delete(`/api/admin/orientation/options/${id}`).set('x-oriachad', '1')).status).toBe(204);
    expect(await t.db.select().from(orientationOptions)).toHaveLength(0);
    expect((await admin.delete(`/api/admin/orientation/options/${id}`).set('x-oriachad', '1')).status).toBe(404);
  });
});
