import type supertest from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ImportRegistry } from '../src/imports/registry';
import { createTestApp, type TestApp } from './support/app';
import { makeXlsx } from './support/make-xlsx';
import { testPeopleImportDef } from './support/test-import';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

async function uploadSpreadsheet(agent: supertest.Agent, buffer: Buffer, filename = 'sheet.xlsx'): Promise<number> {
  const res = await agent
    .post('/api/files?kind=SPREADSHEET')
    .set('x-oriachad', '1')
    .attach('file', buffer, filename);
  expect(res.status).toBe(201);
  return res.body.id;
}

describe('imports pipeline (check-all report and all-or-nothing commit)', () => {
  let t: TestApp;
  let registry: ImportRegistry;

  beforeAll(async () => {
    t = await createTestApp();
    registry = t.app.get(ImportRegistry);
    registry.register(testPeopleImportDef);
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
  });

  it('check reports every issue at once (a file with 3 bad rows → 3 issues, canCommit=false)', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    // 1 header row, 1 valid row, 3 bad rows
    const buffer = await makeXlsx([
      ['الاسم واللقب', 'تاريخ الميلاد', 'المعدل'],
      ['سعيد', '10/05/2008', '14.5'], // valid
      ['', '12/05/2008', '12'], // bad name (row 3)
      ['مراد', '31/02/2008', '11'], // bad date (row 4)
      ['منى', 'not-a-date', '15'], // bad date (row 5)
    ]);

    const fileId = await uploadSpreadsheet(agent, buffer);

    const checkRes = await agent
      .post('/api/imports/TEST_PEOPLE/check')
      .set('x-oriachad', '1')
      .send({ fileId });

    expect(checkRes.status).toBe(200);
    expect(checkRes.body.canCommit).toBe(false);
    expect(checkRes.body.issues).toHaveLength(3);
    expect(checkRes.body.issues.map((i: any) => i.row)).toEqual([3, 4, 5]);
  });

  it('commit with issues → IMPORT_HAS_ERRORS', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const buffer = await makeXlsx([
      ['الاسم واللقب', 'تاريخ الميلاد', 'المعدل'],
      ['سعيد', '10/05/2008', '14.5'],
      ['مراد', '31/02/2008', '11'], // bad date (row 3)
    ]);

    const fileId = await uploadSpreadsheet(agent, buffer);

    const commitRes = await agent
      .post('/api/imports/TEST_PEOPLE/commit')
      .set('x-oriachad', '1')
      .send({ fileId });

    expect(commitRes.status).toBe(400);
    expect(commitRes.body.code).toBe('IMPORT_HAS_ERRORS');
    expect(commitRes.body.details.issues).toHaveLength(1);
  });

  it('commit skipping exactly the bad rows → committed = valid count, and batch lists skipped rows', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const buffer = await makeXlsx([
      ['الاسم واللقب', 'تاريخ الميلاد', 'المعدل'],
      ['سعيد', '10/05/2008', '14.5'], // row 2 (valid)
      ['مراد', '31/02/2008', '11'], // row 3 (bad)
      ['فاطمة', '15/09/2008', '16'], // row 4 (valid)
    ]);

    const fileId = await uploadSpreadsheet(agent, buffer);

    const commitRes = await agent
      .post('/api/imports/TEST_PEOPLE/commit')
      .set('x-oriachad', '1')
      .send({ fileId, skipRows: [3] });

    expect(commitRes.status).toBe(200);
    expect(commitRes.body.committed).toBe(2);

    // Verify history lists the batch with skipped rows
    const batches = await agent.get('/api/imports?kind=TEST_PEOPLE');
    expect(batches.status).toBe(200);
    expect(batches.body).toHaveLength(1);
    expect(batches.body[0].committedRows).toBe(2);
    expect(batches.body[0].skippedRows).toHaveLength(1);
    expect(batches.body[0].skippedRows[0].row).toBe(3);
  });

  it('a row named "FAIL" → 0 notifications and no batch row (rollback)', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const buffer = await makeXlsx([
      ['الاسم واللقب', 'تاريخ الميلاد', 'المعدل'],
      ['سعيد', '10/05/2008', '14.5'],
      ['FAIL', '11/05/2008', '10'], // triggers commit failure
    ]);

    const fileId = await uploadSpreadsheet(agent, buffer);

    // Commit throws
    const commitRes = await agent
      .post('/api/imports/TEST_PEOPLE/commit')
      .set('x-oriachad', '1')
      .send({ fileId });

    expect(commitRes.status).toBe(500);

    // No notifications written
    const notifs = await agent.get('/api/notifications');
    const imported = notifs.body.filter((n: any) => n.kind === 'IMPORTED_PERSON');
    expect(imported).toHaveLength(0);

    // No batch recorded
    const batches = await agent.get('/api/imports');
    expect(batches.body).toHaveLength(0);
  });

  it('a merged title cell does not shift the columns', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const buffer = await makeXlsx(
      [
        ['عنوان مدمج أعلى الجدول', ''], // A1:B1 merged
        ['الاسم واللقب', 'تاريخ الميلاد', 'المعدل'], // row 2
        ['ياسين', '01/01/2008', '13'], // row 3
      ],
      { merges: ['A1:B1'] },
    );

    const fileId = await uploadSpreadsheet(agent, buffer);

    const checkRes = await agent
      .post('/api/imports/TEST_PEOPLE/check')
      .set('x-oriachad', '1')
      .send({ fileId });

    expect(checkRes.status).toBe(200);
    expect(checkRes.body.headerRow).toBe(2);
    expect(checkRes.body.validRows).toBe(1);
    expect(checkRes.body.preview[0].name).toBe('ياسين');
  });

  it('a header mismatch → IMPORT_HEADER_MISMATCH with missing containing birthDate', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const buffer = await makeXlsx([
      ['الاسم واللقب', 'المعدل'], // missing birthDate
      ['بلال', '15'],
    ]);

    const fileId = await uploadSpreadsheet(agent, buffer);

    const checkRes = await agent
      .post('/api/imports/TEST_PEOPLE/check')
      .set('x-oriachad', '1')
      .send({ fileId });

    expect(checkRes.status).toBe(400);
    expect(checkRes.body.code).toBe('IMPORT_HEADER_MISMATCH');
    expect(checkRes.body.details.missing).toContain('birthDate');
  });

  it("another adviser's fileId → 404", async () => {
    await createCurrentYear(t);
    const estId = await createEstablishment(t.db);
    const a = await createUser(t.db, { establishmentId: estId });
    const b = await createUser(t.db, { establishmentId: estId });

    const agentA = await loginAgent(t, a.user.email, a.password);
    const agentB = await loginAgent(t, b.user.email, b.password);

    const buffer = await makeXlsx([['الاسم واللقب', 'تاريخ الميلاد']]);
    const fileIdA = await uploadSpreadsheet(agentA, buffer);

    // Adviser B attempts to check Adviser A's file
    const res = await agentB
      .post('/api/imports/TEST_PEOPLE/check')
      .set('x-oriachad', '1')
      .send({ fileId: fileIdA });

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });

  it('a read-only year → commit gets 403', async () => {
    const { pastId } = await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const buffer = await makeXlsx([
      ['الاسم واللقب', 'تاريخ الميلاد', 'المعدل'],
      ['سعيد', '10/05/2008', '14.5'],
    ]);

    const fileId = await uploadSpreadsheet(agent, buffer);

    const commitRes = await agent
      .post('/api/imports/TEST_PEOPLE/commit')
      .set('x-oriachad', '1')
      .set('x-school-year', String(pastId))
      .send({ fileId });

    expect(commitRes.status).toBe(403);
    expect(commitRes.body.code).toBe('YEAR_READ_ONLY');
  });
});
