import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import {
  analysisCompletions,
  analysisRules,
  diagnoses,
  followUps,
  interviews,
  students,
  termAnalysisSnapshots,
} from '../src/db/schema/index';
import { DiagnosesService } from '../src/casework/diagnoses.service';
import { seedCurriculum } from '../src/db/seeds/curriculum';
import { createTestApp, type TestApp } from './support/app';
import { seedGoldenStudents } from './support/golden';
import { makeXlsx } from './support/make-xlsx';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

/** The live term analysis (TERM_ANALYSIS, task 3.6). */
describe('term analysis (live)', () => {
  let t: TestApp;
  let establishmentId: number;
  let pastYearId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    await seedCurriculum(t.db);
    establishmentId = await createEstablishment(t.db, 'متوسطة الاختبار', 'MIDDLE');
    pastYearId = (await createCurrentYear(t)).pastId;
  });

  let lastAdviserId = 0;
  async function adviser(withStudents = true): Promise<Agent> {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    lastAdviserId = user.id;
    const agent = await loginAgent(t, user.email, password);
    if (withStudents) await seedGoldenStudents(t, agent);
    return agent;
  }

  /** T1 sheet for 4AM1: MATH marks and the official average of two golden students. */
  async function importT1(agent: Agent) {
    const upload = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach(
        'file',
        await makeXlsx([
          ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات', 'المعدل'],
          ['أحمد بن زهرة', '2011-04-01', '7', '8.5'],
          ['سمير بلخير', '2011-04-02', '13', '12'],
        ]),
        't1.xlsx',
      );
    const options = { term: 'T1', classCode: '4AM1' };
    const commit = await agent
      .post('/api/imports/GRADES/commit')
      .set('x-oriachad', '1')
      .send({ fileId: upload.body.id, options });
    expect(commit.status).toBe(200);
  }

  const readiness = (body: { readiness: Array<{ code: string; level: string; detailAr?: string[] }> }, code: string) =>
    body.readiness.find((r) => r.code === code)!;

  it('without grades for the term, readiness blocks and there is no result', async () => {
    const agent = await adviser();
    const res = await agent.get('/api/analyses/term-analysis?term=T1');
    expect(res.status).toBe(200);
    expect(readiness(res.body, 'NO_TERM_GRADES').level).toBe('BLOCKING');
    expect(res.body.result).toBeNull();
  });

  it('with grades for one class, it shows the class and lists the incomplete ones', async () => {
    const agent = await adviser();
    await importT1(agent);
    const res = await agent.get('/api/analyses/term-analysis?term=T1');
    expect(res.status).toBe(200);
    const incomplete = readiness(res.body, 'INCOMPLETE_CLASSES');
    expect(incomplete.level).toBe('WARNING');
    expect(incomplete.detailAr!.some((l) => l.startsWith('4AM2'))).toBe(true);
    const c = res.body.result.classes.find((x: { code: string }) => x.code === '4AM1');
    expect(c).toMatchObject({ withAverage: 2, average: 10.25, passCount: 1, below10Count: 1 });
  });

  it('a term-analysis student rule explains its finding with «معدل الفصل»', async () => {
    const [d] = await t.db.insert(diagnoses).values({ categoryAr: 'دراسي', titleAr: 'صعوبات دراسية' }).returning();
    await t.db.insert(analysisRules).values({
      analysis: 'TERM_ANALYSIS',
      schoolType: 'ALL',
      target: 'STUDENT',
      combine: 'AND',
      conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } }],
      diagnosisId: d!.id,
      proposeGroup: true,
    });
    const agent = await adviser();
    await importT1(agent);
    const res = await agent.get('/api/analyses/term-analysis?term=T1');
    expect(res.body.result.findings).toHaveLength(1);
    expect(res.body.result.findings[0].whyAr).toBe('معدل الفصل 8.50 ✓ (معدل الفصل < 10)');
    expect(res.body.rules[0].textAr).toBe('معدل الفصل < 10');
    expect(res.body.result.proposedGroups[0].studentIds).toHaveLength(1);
  });

  it("adviser B never sees adviser A's students", async () => {
    const a = await adviser();
    await importT1(a);
    const b = await adviser(false);
    const res = await b.get('/api/analyses/term-analysis?term=T1');
    expect(readiness(res.body, 'NO_ENROLLMENTS').level).toBe('BLOCKING');
    expect(res.body.result).toBeNull();
  });

  it('an unknown term is a 400', async () => {
    const agent = await adviser(false);
    const res = await agent.get('/api/analyses/term-analysis?term=T4');
    expect(res.status).toBe(400);
  });
  describe('saved result (task 3.4)', () => {
    const save = (agent: Agent, term = 'T1') =>
      agent.post('/api/analyses/term-analysis/save').set('x-oriachad', '1').send({ term });

    it('saving stores one copy per term, completes the analysis step for that term, and shows it as current', async () => {
      const agent = await adviser();
      await importT1(agent);
      const first = await save(agent);
      expect(first.status).toBe(201);
      expect(typeof first.body.savedAt).toBe('string');
      expect((await save(agent)).status).toBe(201);
      expect(await t.db.select().from(termAnalysisSnapshots)).toHaveLength(1);
      const completions = await t.db
        .select()
        .from(analysisCompletions)
        .where(and(eq(analysisCompletions.analysisCode, 'TERM_ANALYSIS'), eq(analysisCompletions.term, 'T1')));
      expect(completions).toHaveLength(1);
      const res = await agent.get('/api/analyses/term-analysis?term=T1');
      expect(res.body.saved).toMatchObject({ stale: false });
    });

    it('a grade change after saving marks the saved copy as stale', async () => {
      const agent = await adviser();
      await importT1(agent);
      await save(agent);
      const [s] = await t.db
        .select({ id: students.id })
        .from(students)
        .where(and(eq(students.adviserId, lastAdviserId), eq(students.fullName, 'سمير بلخير')));
      const typed = await agent
        .put('/api/grades/batch')
        .set('x-oriachad', '1')
        .send({ term: 'T1', changes: [], averages: [{ studentId: s!.id, value: 13 }] });
      expect(typed.status).toBe(200);
      const res = await agent.get('/api/analyses/term-analysis?term=T1');
      expect(res.body.saved.stale).toBe(true);
    });

    it('saving is refused while readiness blocks', async () => {
      const agent = await adviser();
      expect((await save(agent)).status).toBe(409);
    });

    it('a past year shows only its saved copy and cannot be saved again', async () => {
      const agent = await adviser();
      await importT1(agent);
      await save(agent);
      const [snapshot] = await t.db.select().from(termAnalysisSnapshots);
      await t.db.insert(termAnalysisSnapshots).values({ ...snapshot!, id: undefined, schoolYearId: pastYearId });

      const past = await agent.get('/api/analyses/term-analysis?term=T1').set('x-school-year', String(pastYearId));
      expect(past.status).toBe(200);
      expect(past.body.readiness).toContainEqual(expect.objectContaining({ code: 'PAST_YEAR_HISTORY_ONLY' }));
      expect(past.body.result.classes.find((c: { code: string }) => c.code === '4AM1').withAverage).toBe(2);
      expect(past.body.saved).toMatchObject({ stale: false });
      const refused = await save(agent).set('x-school-year', String(pastYearId));
      expect(refused.status).toBe(403);
    });
  });
  describe('actions from the saved result (task 3.5)', () => {
    async function studentRule(): Promise<number> {
      const [d] = await t.db.insert(diagnoses).values({ categoryAr: 'دراسي', titleAr: 'صعوبات دراسية' }).returning();
      const [r] = await t.db
        .insert(analysisRules)
        .values({
          analysis: 'TERM_ANALYSIS',
          schoolType: 'ALL',
          target: 'STUDENT',
          combine: 'AND',
          conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } }],
          diagnosisId: d!.id,
          proposeGroup: true,
        })
        .returning();
      return r!.id;
    }
    const studentId = async (fullName: string) => {
      const [s] = await t.db
        .select({ id: students.id })
        .from(students)
        .where(and(eq(students.adviserId, lastAdviserId), eq(students.fullName, fullName)));
      return s!.id;
    };
    const post = (agent: Agent, path: string, body: object) =>
      agent.post(`/api/analyses/term-analysis/${path}`).set('x-oriachad', '1').send(body);

    it('accepting a proposed group twice gives the same group', async () => {
      const ruleId = await studentRule();
      const agent = await adviser();
      await importT1(agent);
      await post(agent, 'save', { term: 'T1' });
      const first = await post(agent, 'groups', { term: 'T1', ruleId });
      expect(first.status).toBe(201);
      const second = await post(agent, 'groups', { term: 'T1', ruleId });
      expect(second.body.id).toBe(first.body.id);
    });

    it('plans an interview for a matched student, and refuses a student the rule did not match', async () => {
      const ruleId = await studentRule();
      const agent = await adviser();
      await importT1(agent);
      await post(agent, 'save', { term: 'T1' });
      const ok = await post(agent, 'interviews', {
        term: 'T1',
        ruleId,
        studentId: await studentId('أحمد بن زهرة'),
        clientSubmissionId: '11111111-1111-4111-8111-111111111111',
      });
      expect(ok.status).toBe(201);
      const refused = await post(agent, 'interviews', {
        term: 'T1',
        ruleId,
        studentId: await studentId('سمير بلخير'),
        clientSubmissionId: '22222222-2222-4222-8222-222222222222',
      });
      expect(refused.status).toBe(404);
    });

    it('a retried interview request returns the first interview, it does not plan a second one', async () => {
      const ruleId = await studentRule();
      const agent = await adviser();
      await importT1(agent);
      await post(agent, 'save', { term: 'T1' });
      const body = {
        term: 'T1',
        ruleId,
        studentId: await studentId('أحمد بن زهرة'),
        clientSubmissionId: '33333333-3333-4333-8333-333333333333',
      };
      const first = await post(agent, 'interviews', body);
      const retry = await post(agent, 'interviews', body);
      expect(first.status).toBe(201);
      expect(retry.status).toBe(200);
      expect(retry.body.id).toBe(first.body.id);
      expect(await t.db.select().from(interviews)).toHaveLength(1);
    });

    it('without a saved copy, or for another adviser, the action is 404', async () => {
      const ruleId = await studentRule();
      const a = await adviser();
      await importT1(a);
      expect((await post(a, 'groups', { term: 'T1', ruleId })).status).toBe(404);
      await post(a, 'save', { term: 'T1' });
      const b = await adviser(false);
      expect((await post(b, 'groups', { term: 'T1', ruleId })).status).toBe(404);
    });

    it('creates an individual follow-up card from a student finding and is idempotent while open', async () => {
      const ruleId = await studentRule();
      const a = await adviser();
      await importT1(a);
      await post(a, 'save', { term: 'T1' });
      const ahmed = await studentId('أحمد بن زهرة');
      const samir = await studentId('سمير بلخير');

      const first = await post(a, 'follow-ups', { term: 'T1', ruleId, studentId: ahmed });
      expect(first.status).toBe(201);

      const repeat = await post(a, 'follow-ups', { term: 'T1', ruleId, studentId: ahmed });
      expect(repeat.status).toBe(200);
      expect(repeat.body.id).toBe(first.body.id);
      expect(await t.db.select().from(followUps)).toHaveLength(1);

      const unmatched = await post(a, 'follow-ups', { term: 'T1', ruleId, studentId: samir });
      expect(unmatched.status).toBe(404);
    });
  });
  it('the analysis cards show the saved term results (TERM_RESULTS part)', async () => {
    const agent = await adviser();
    await importT1(agent);
    const save = await agent.post('/api/analyses/term-analysis/save').set('x-oriachad', '1').send({ term: 'T1' });
    expect(save.status).toBe(201);
    const res = await agent.post('/api/analyses/cards/compute').set('x-oriachad', '1');
    expect(res.status).toBe(200);
    const cards = Object.values(res.body.dataset.classes) as Array<{ label: string; parts: Array<{ key: string; data: { rows: unknown[] } }> }>;
    const withTerm = cards.flatMap((c) => c.parts.filter((p) => p.key === 'TERM_RESULTS'));
    expect(withTerm.length).toBeGreaterThan(0);
    expect(res.body.dataset.establishment.parts.find((p: { key: string }) => p.key === 'TERM_RESULTS').data.rows).toEqual([
      expect.objectContaining({ term: 'T1', average: 10.25, passRate: 50 }),
    ]);
  });

  it('diagnosis snapshots in one batch are the same as one by one', async () => {
    const rows = await t.db
      .insert(diagnoses)
      .values([
        { categoryAr: 'دراسي', titleAr: 'أ' },
        { categoryAr: 'نفسي', titleAr: 'ب' },
      ])
      .returning();
    const service = t.app.get(DiagnosesService);
    const batch = await service.snapshotsByIds(rows.map((r) => r.id));
    for (const r of rows) expect(batch.get(r.id)).toEqual(await service.snapshot(r.id));
    expect((await service.snapshotsByIds([])).size).toBe(0);
  });

  it('report endpoint requires a saved copy and returns the official report view once saved', async () => {
    const agent = await adviser();
    await importT1(agent);
    const before = await agent.get('/api/analyses/term-analysis/report?term=T1');
    expect(before.status).toBe(404);
    await agent.post('/api/analyses/term-analysis/save').set('x-oriachad', '1').send({ term: 'T1' });
    const after = await agent.get('/api/analyses/term-analysis/report?term=T1');
    expect(after.status).toBe(200);
    expect(after.body.term).toBe('T1');
    expect(after.body.termLabelAr).toBe('الفصل الأول');
    expect(after.body.establishment.headcount).toBeGreaterThan(0);
  });

  it('export.xlsx returns a valid Excel workbook', async () => {
    const agent = await adviser();
    await importT1(agent);
    const res = await agent
      .get('/api/analyses/term-analysis/export.xlsx?term=T1')
      .buffer(true)
      .parse((r, cb) => {
        const chunks: Buffer[] = [];
        r.on('data', (c: Buffer) => chunks.push(c));
        r.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('spreadsheetml.sheet');
    expect(Buffer.isBuffer(res.body) ? res.body.subarray(0, 2).toString() : '').toBe('PK');
  });

  it('computes yearOverYear when the previous school year has a saved snapshot for the same term', async () => {
    const agent = await adviser();
    await importT1(agent);
    await agent.post('/api/analyses/term-analysis/save').set('x-oriachad', '1').send({ term: 'T1' });
    const [currentSnap] = await t.db.select().from(termAnalysisSnapshots);
    await t.db.insert(termAnalysisSnapshots).values({
      adviserId: currentSnap!.adviserId,
      schoolYearId: pastYearId,
      term: 'T1',
      savedAt: new Date('2025-12-15T10:00:00Z'),
      gradesVersion: null,
      payload: currentSnap!.payload,
    });

    const res = await agent.get('/api/analyses/term-analysis?term=T1');
    expect(res.status).toBe(200);
    expect(res.body.yearOverYear).toEqual(
      expect.objectContaining({
        establishment: expect.objectContaining({ averageDelta: 0, passRateDelta: 0 }),
      }),
    );
  });

  it('records saved-copy history and computes diffWithPrevious across saves', async () => {
    const agent = await adviser();
    await importT1(agent);
    await agent.post('/api/analyses/term-analysis/save').set('x-oriachad', '1').send({ term: 'T1' });
    await agent.post('/api/analyses/term-analysis/save').set('x-oriachad', '1').send({ term: 'T1' });

    const res = await agent.get('/api/analyses/term-analysis?term=T1');
    expect(res.status).toBe(200);
    expect(res.body.history).toHaveLength(2);
    expect(res.body.diffWithPrevious).toEqual(
      expect.objectContaining({
        averageDelta: 0,
        passRateDelta: 0,
        headcountDelta: 0,
        addedFindings: 0,
        removedFindings: 0,
      }),
    );
  });

  it('run=false returns readiness with null result before saving, and returns the saved result after saving', async () => {
    const agent = await adviser();
    await importT1(agent);

    const beforeSave = await agent.get('/api/analyses/term-analysis?term=T1&run=false');
    expect(beforeSave.status).toBe(200);
    expect(beforeSave.body.readiness.length).toBeGreaterThan(0);
    expect(beforeSave.body.result).toBeNull();

    await agent.post('/api/analyses/term-analysis/save').set('x-oriachad', '1').send({ term: 'T1' });

    const afterSave = await agent.get('/api/analyses/term-analysis?term=T1&run=false');
    expect(afterSave.status).toBe(200);
    expect(afterSave.body.saved).not.toBeNull();
    expect(afterSave.body.result).not.toBeNull();
  });
});
