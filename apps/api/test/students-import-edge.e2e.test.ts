import { eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { students } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { makeXlsx } from './support/make-xlsx';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

const HEADER = ['رقم التعريف', 'اللقب والاسم', 'تاريخ الميلاد', 'الجنس', 'القسم', 'الإعادة'];

describe('student import: twins and returning students (review findings I2, I3)', () => {
  let t: TestApp;
  let agent: Agent;
  let adviserId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    const establishmentId = await createEstablishment(t.db);
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId, schoolType: 'SECONDARY' });
    adviserId = user.id;
    agent = await loginAgent(t, user.email, password);
  });

  async function upload(rows: string[][]): Promise<number> {
    const res = await agent.post('/api/files?kind=SPREADSHEET').attach('file', await makeXlsx([HEADER, ...rows]), 'students.xlsx');
    return res.body.id as number;
  }
  const check = (fileId: number) => agent.post('/api/imports/STUDENTS/check').send({ fileId });
  const commit = (fileId: number) => agent.post('/api/imports/STUDENTS/commit').send({ fileId });
  const all = () => t.db.select().from(students).where(eq(students.adviserId, adviserId));

  it('two rows with the same name and birth date and no ids are flagged, not merged', async () => {
    const fileId = await upload([
      ['', 'محمد بن يوسف', '2008-01-01', 'ذكر', '1AS1', 'لا'],
      ['', 'مُحمّد بن يُوسف', '2008-01-01', 'ذكر', '1AS2', 'لا'],
    ]);
    const report = await check(fileId);
    expect(report.body.canCommit).toBe(false);
    expect(report.body.issues).toContainEqual(expect.objectContaining({ code: 'DUPLICATE_STUDENT', row: 3 }));
    expect((await commit(fileId)).status).toBe(400);
    expect(await all()).toEqual([]);
  });

  it('twins with different Ministry ids are two students', async () => {
    const fileId = await upload([
      ['1001', 'محمد بن يوسف', '2008-01-01', 'ذكر', '1AS1', 'لا'],
      ['1002', 'مُحمّد بن يُوسف', '2008-01-01', 'ذكر', '1AS2', 'لا'],
    ]);
    expect((await check(fileId)).body.canCommit).toBe(true);
    expect((await commit(fileId)).body.committed).toBe(2);
    const rows = await all();
    expect(rows.map((s) => s.matricule).sort()).toEqual(['1001', '1002']);
    // Importing the same file again updates them in place instead of creating more.
    expect((await commit(await upload([
      ['1001', 'محمد بن يوسف', '2008-01-01', 'ذكر', '1AS1', 'لا'],
      ['1002', 'مُحمّد بن يُوسف', '2008-01-01', 'ذكر', '1AS2', 'لا'],
    ]))).body.committed).toBe(2);
    expect(await all()).toHaveLength(2);
  });

  it('a student who left and is in the Ministry list again is active again', async () => {
    const rows = [['1001', 'أحمد بن علي', '2008-02-01', 'ذكر', '1AS1', 'لا']];
    await commit(await upload(rows));
    const [s] = await all();
    await t.db.update(students).set({ status: 'REMOVED', leftOn: '2026-01-10' }).where(eq(students.id, s!.id));

    expect((await commit(await upload(rows))).status).toBe(200);
    const [back] = await all();
    expect(back).toMatchObject({ id: s!.id, status: 'ACTIVE', leftOn: null });
    expect(await all()).toHaveLength(1);
  });
});
