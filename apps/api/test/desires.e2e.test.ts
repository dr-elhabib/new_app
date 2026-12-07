import type { ClassDesiresResponse, ClassRow, DesireChangeView } from '@oriachad/shared';
import ExcelJS from 'exceljs';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { orientationOptions } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { STREAM_ID } from './support/db';
import { seedGoldenStudents } from './support/golden';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

/** Student wishes (الرغبات): one save per class, owner-scoped, and an Excel template that imports back. */
describe('student desires', () => {
  let t: TestApp;
  let establishmentId: number;
  let optionST: number;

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
    const [st] = await t.db
      .insert(orientationOptions)
      .values({ levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', targetStreamId: STREAM_ID['ST']!, nameAr: 'جذع مشترك علوم وتكنولوجيا' })
      .returning();
    optionST = st!.id;
  });

  async function adviser(): Promise<Agent> {
    const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId });
    const agent = await loginAgent(t, user.email, password);
    await seedGoldenStudents(t, agent);
    return agent;
  }

  async function grid(agent: Agent, code = '4AM1'): Promise<ClassDesiresResponse> {
    const classes = (await agent.get('/api/classes').set('x-oriachad', '1')).body as ClassRow[];
    const classId = classes.find((c) => c.code === code)!.id;
    const res = await agent.get(`/api/orientation/desires?classId=${classId}`).set('x-oriachad', '1');
    expect(res.status).toBe(200);
    return res.body as ClassDesiresResponse;
  }

  const save = (agent: Agent, classId: number, items: object[]) =>
    agent.put(`/api/orientation/desires/class/${classId}`).set('x-oriachad', '1').send({ items });

  it('saves a class in one request and reports its completeness', async () => {
    const agent = await adviser();
    const before = await grid(agent);
    expect(before.allowedOptions.map((o) => o.id)).toEqual([optionST]);
    const studentId = before.students[0]!.studentId;
    const res = await save(agent, before.classId, [{ studentId, wishes: [{ rank: 1, optionId: optionST }] }]);
    expect(res.status).toBe(200);
    const after = res.body as ClassDesiresResponse;
    expect(after.completeness).toMatchObject({ filled: 1, total: before.students.length });
    expect(after.students.find((s) => s.studentId === studentId)!.wishes).toEqual([
      { rank: 1, optionId: optionST, optionNameAr: 'جذع مشترك علوم وتكنولوجيا', optionType: 'STREAM' },
    ]);
  });

  it('refuses the same student twice in one save', async () => {
    const agent = await adviser();
    const g = await grid(agent);
    const studentId = g.students[0]!.studentId;
    const wishes = [{ rank: 1, optionId: optionST }];
    const res = await save(agent, g.classId, [
      { studentId, wishes },
      { studentId, wishes: [] },
    ]);
    expect(res.status).toBe(400);
  });

  it("adviser B can neither read nor write adviser A's class", async () => {
    const a = await adviser();
    const g = await grid(a);
    const b = await adviser();
    expect((await b.get(`/api/orientation/desires?classId=${g.classId}`).set('x-oriachad', '1')).status).toBe(404);
    const write = await save(b, g.classId, [{ studentId: g.students[0]!.studentId, wishes: [{ rank: 1, optionId: optionST }] }]);
    expect(write.status).toBe(404);
    expect((await b.get(`/api/orientation/desires/template/${g.classId}`).set('x-oriachad', '1')).status).toBe(404);
  });

  it('fills the template with each student name and birth date', async () => {
    const agent = await adviser();
    const g = await grid(agent);
    const res = await agent
      .get(`/api/orientation/desires/template/${g.classId}`)
      .set('x-oriachad', '1')
      .buffer(true)
      .parse((r, done) => {
        const chunks: Buffer[] = [];
        r.on('data', (c: Buffer) => chunks.push(c));
        r.on('end', () => done(null, Buffer.concat(chunks)));
      });
    expect(res.status).toBe(200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.body as Buffer);
    const sheet = wb.getWorksheet('الرغبات')!;
    expect(sheet.getRow(1).getCell(2).value).toBe('تاريخ الميلاد');
    expect(sheet.getRow(2).getCell(1).value).toBe(g.students[0]!.studentNameAr);
    expect(String(sheet.getRow(2).getCell(2).value)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("GET history/:studentId returns the student's changes in order and 404 for another adviser", async () => {
    const a = await adviser();
    const g = await grid(a);
    const studentId = g.students[0]!.studentId;

    await save(a, g.classId, [{ studentId, wishes: [{ rank: 1, optionId: optionST }] }]);
    await a
      .put(`/api/orientation/desires/class/${g.classId}`)
      .set('x-oriachad', '1')
      .send({ source: 'ENTRY', items: [{ studentId, wishes: [], reasonAr: 'تغيير بعد مقابلة' }] });

    const histRes = await a.get(`/api/orientation/desires/history/${studentId}`).set('x-oriachad', '1');
    expect(histRes.status).toBe(200);
    const hist = histRes.body as DesireChangeView[];
    expect(hist).toHaveLength(2);
    expect(hist[0]).toMatchObject({ studentId, source: 'GRID', before: [], after: [{ rank: 1, optionId: optionST }] });
    expect(hist[1]).toMatchObject({ studentId, source: 'ENTRY', before: [{ rank: 1, optionId: optionST }], after: [], reasonAr: 'تغيير بعد مقابلة' });

    const b = await adviser();
    const forbiddenHist = await b.get(`/api/orientation/desires/history/${studentId}`).set('x-oriachad', '1');
    expect(forbiddenHist.status).toBe(404);
  });

  it('import commit records IMPORT changes', async () => {
    const a = await adviser();
    const g = await grid(a);
    const st = g.students[0]!;

    const [voc] = await t.db
      .insert(orientationOptions)
      .values({ levelCode: '4AM', sourceStreamCode: null, type: 'VOCATIONAL_TRAINING', nameAr: 'التكوين المهني' })
      .returning();

    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('الرغبات');
    sheet.addRow(['اللقب والاسم', 'تاريخ الميلاد', 'الرغبة 1']);
    const stuRes = await a.get(`/api/students/${st.studentId}`).set('x-oriachad', '1');
    const birthDate = (stuRes.body as { birthDate: string }).birthDate;
    sheet.addRow([st.studentNameAr, birthDate, 'التكوين المهني']);
    const buf = Buffer.from(await wb.xlsx.writeBuffer());

    const uploadRes = await a
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', buf, 'desires.xlsx');
    expect(uploadRes.status).toBe(201);
    const fileId = (uploadRes.body as { id: number }).id;

    const checkRes = await a
      .post('/api/imports/DESIRES/check')
      .set('x-oriachad', '1')
      .send({ fileId, options: { classId: g.classId } });
    expect(checkRes.status, JSON.stringify(checkRes.body)).toBe(200);

    const commitRes = await a
      .post('/api/imports/DESIRES/commit')
      .set('x-oriachad', '1')
      .send({ fileId, options: { classId: g.classId } });
    expect(commitRes.status).toBe(200);

    const histRes = await a.get(`/api/orientation/desires/history/${st.studentId}`).set('x-oriachad', '1');
    expect(histRes.status).toBe(200);
    const hist = histRes.body as DesireChangeView[];
    expect(hist).toHaveLength(1);
    expect(hist[0]).toMatchObject({
      studentId: st.studentId,
      source: 'IMPORT',
      before: [],
      after: [{ rank: 1, optionId: voc!.id }],
      reasonAr: null,
    });
  });
});
