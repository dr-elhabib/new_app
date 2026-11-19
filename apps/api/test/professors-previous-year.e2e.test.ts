import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { classes, professorAssignments } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { makeXlsx } from './support/make-xlsx';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';
import { LEVEL_ID } from './support/db';

describe("last year's professors (review finding I7)", () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  it('the professor import can be run for the previous year, so past schooling can judge professors', async () => {
    await t.reset();
    const establishmentId = await createEstablishment(t.db);
    const { pastId, currentId } = await createCurrentYear(t);
    const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId, schoolType: 'SECONDARY' });
    const agent = await loginAgent(t, user.email, password);
    await t.db.insert(classes).values({ adviserId: user.id, schoolYearId: pastId, code: '1AS1', levelId: LEVEL_ID['1AS']! });

    const upload = await agent
      .post('/api/files?kind=SPREADSHEET')
      .attach('file', await makeXlsx([['اللقب والاسم', 'المادة', 'الأقسام'], ['محمد بن يوسف', 'رياضيات', '1AS1']]), 'professors.xlsx');
    const fileId = upload.body.id;

    const res = await agent.post('/api/imports/PROFESSORS/commit').set('x-school-year', String(pastId)).send({ fileId });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.committed).toBe(1);

    const rows = await t.db.select().from(professorAssignments).where(eq(professorAssignments.schoolYearId, pastId));
    expect(rows).toHaveLength(1);
    expect(await t.db.select().from(professorAssignments).where(eq(professorAssignments.schoolYearId, currentId))).toEqual([]);
  });

  it('other imports still refuse the previous year', async () => {
    await t.reset();
    const establishmentId = await createEstablishment(t.db);
    const { pastId } = await createCurrentYear(t);
    const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId, schoolType: 'SECONDARY' });
    const agent = await loginAgent(t, user.email, password);
    const upload = await agent
      .post('/api/files?kind=SPREADSHEET')
      .attach('file', await makeXlsx([['رقم التعريف', 'اللقب والاسم', 'تاريخ الميلاد', 'الجنس', 'القسم'], ['1', 'أحمد', '2008-01-01', 'ذكر', '1AS1']]), 's.xlsx');
    const res = await agent.post('/api/imports/STUDENTS/commit').set('x-school-year', String(pastId)).send({ fileId: upload.body.id });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('YEAR_READ_ONLY');
  });
});
