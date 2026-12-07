import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { analysisRules, diagnoses } from '../src/db/schema/index';
import { seedAnalysisRules } from '../src/db/seeds/analysis-rules';
import { createTestApp, type TestApp } from './support/app';
import { createEstablishment, createUser, loginAgent } from './support/users';

describe('Analysis rules (admin, 2.26)', () => {
  let t: TestApp;
  let establishmentId: number;
  let diagnosisId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);
    const [d] = await t.db
      .insert(diagnoses)
      .values({ categoryAr: 'دراسي', titleAr: 'تحصيل متوسط في المواد الأساسية' })
      .returning();
    diagnosisId = d!.id;
  });

  async function as(role: 'ADMIN' | 'ADVISER'): Promise<Agent> {
    const { user, password } = await createUser(t.db, {
      role,
      status: 'ACTIVE',
      establishmentId,
      ...(role === 'ADVISER' ? { schoolType: 'SECONDARY' as const } : {}),
    });
    return loginAgent(t, user.email, password);
  }

  const band = (subject: string) => ({
    metric: { kind: 'SUBJECT_AVERAGE', subject },
    min: { value: 10, inclusive: false },
    max: { value: 14, inclusive: true },
  });
  const ruleBody = (over: Record<string, unknown> = {}) => ({
    analysis: 'PAST_SCHOOLING',
    schoolType: 'ALL',
    target: 'STUDENT',
    combine: 'OR',
    conditions: [band('MATH'), band('AR')],
    diagnosisId,
    proposeGroup: true,
    ...over,
  });

  it('creates a rule linked to a diagnosis and shows it as text', async () => {
    const admin = await as('ADMIN');
    const res = await admin.post('/api/admin/analysis-rules').send(ruleBody());
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      diagnosisId,
      diagnosisTitleAr: 'تحصيل متوسط في المواد الأساسية',
      textAr: '10 < الرياضيات ≤ 14 أو 10 < اللغة العربية ≤ 14',
    });
    const byDiagnosis = await admin.get(`/api/admin/analysis-rules?diagnosisId=${diagnosisId}`);
    expect(byDiagnosis.body).toHaveLength(1);
  });

  it('rule without diagnosis → 400 field diagnosisId', async () => {
    const admin = await as('ADMIN');
    const { diagnosisId: _omit, ...noDiagnosis } = ruleBody();
    const res = await admin.post('/api/admin/analysis-rules').send(noDiagnosis);
    expect(res.status).toBe(400);
    expect(res.body.field).toBe('diagnosisId');
    const unknown = await admin.post('/api/admin/analysis-rules').send(ruleBody({ diagnosisId: 999999 }));
    expect(unknown.status).toBe(404);
  });

  it('min greater than max → 400; a condition needs a bound', async () => {
    const admin = await as('ADMIN');
    const inverted = await admin.post('/api/admin/analysis-rules').send(
      ruleBody({
        conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, min: { value: 14, inclusive: true }, max: { value: 10, inclusive: true } }],
      }),
    );
    expect(inverted.status).toBe(400);
    const unbounded = await admin
      .post('/api/admin/analysis-rules')
      .send(ruleBody({ conditions: [{ metric: { kind: 'GENERAL_AVERAGE' } }] }));
    expect(unbounded.status).toBe(400);
  });

  it('preview returns the text form without saving', async () => {
    const admin = await as('ADMIN');
    const res = await admin.post('/api/admin/analysis-rules/preview').send(ruleBody({ combine: 'AND' }));
    expect(res.status).toBe(200);
    expect(res.body.textAr).toBe('10 < الرياضيات ≤ 14 و 10 < اللغة العربية ≤ 14');
    expect((await admin.get('/api/admin/analysis-rules')).body).toEqual([]);
  });

  it('archiving a diagnosis used by a rule → 409 DIAGNOSIS_IN_USE; after archiving the rule it works', async () => {
    const admin = await as('ADMIN');
    const rule = await admin.post('/api/admin/analysis-rules').send(ruleBody());
    const blocked = await admin.post(`/api/admin/diagnoses/${diagnosisId}/archive`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('DIAGNOSIS_IN_USE');

    expect((await admin.post(`/api/admin/analysis-rules/${rule.body.id}/archive`)).status).toBe(204);
    expect((await admin.post(`/api/admin/diagnoses/${diagnosisId}/archive`)).status).toBe(204);
  });

  it('updates a rule; advisers cannot reach admin rules', async () => {
    const admin = await as('ADMIN');
    const rule = await admin.post('/api/admin/analysis-rules').send(ruleBody());
    const updated = await admin
      .put(`/api/admin/analysis-rules/${rule.body.id}`)
      .send(ruleBody({ combine: 'AND', proposeGroup: false }));
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({ combine: 'AND', proposeGroup: false });

    const adviser = await as('ADVISER');
    expect((await adviser.get('/api/admin/analysis-rules')).status).toBe(403);
  });

  it('the seed adds default rules for each analysis, linked to a diagnosis, once', async () => {
    await seedAnalysisRules(t.db);
    await seedAnalysisRules(t.db);
    const rules = await t.db.select().from(analysisRules);
    expect(rules.length).toBeGreaterThanOrEqual(6);
    expect(rules.every((r) => r.diagnosisId > 0)).toBe(true);
    expect(new Set(rules.map((r) => r.analysis))).toEqual(
      new Set(['PAST_SCHOOLING', 'TERM_ANALYSIS', 'STREAM_FIT', 'PROGRESSIVE_ORIENTATION']),
    );
    const admin = await as('ADMIN');
    const views = (await admin.get('/api/admin/analysis-rules?analysis=PAST_SCHOOLING')).body;
    expect(views.length).toBeGreaterThanOrEqual(3);
    expect(views.every((v: { diagnosisTitleAr: string }) => v.diagnosisTitleAr.length > 0)).toBe(true);
  });

  it('lists subjects for the condition editor', async () => {
    const admin = await as('ADMIN');
    const res = await admin.get('/api/admin/analysis-rules/subjects');
    expect(res.status).toBe(200);
    expect(res.body).toContainEqual(expect.objectContaining({ code: 'MATH', nameAr: 'الرياضيات' }));
  });
  describe('term analysis rules (D8, D9)', () => {
    const termRule = (over: Record<string, unknown> = {}) =>
      ruleBody({
        analysis: 'TERM_ANALYSIS',
        target: 'STUDENT',
        combine: 'AND',
        conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } }],
        ...over,
      });

    it('keeps the levels a rule is limited to, and names the general average «معدل الفصل»', async () => {
      const admin = await as('ADMIN');
      const res = await admin.post('/api/admin/analysis-rules').send(termRule({ levelCodes: ['4AM'] }));
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ levelCodes: ['4AM'], textAr: 'معدل الفصل < 10' });
      const list = await admin.get(`/api/admin/analysis-rules?diagnosisId=${diagnosisId}`);
      expect(list.body[0].levelCodes).toEqual(['4AM']);
    });

    it('the live preview of a term rule names the general average «معدل الفصل»', async () => {
      const admin = await as('ADMIN');
      const res = await admin.post('/api/admin/analysis-rules/preview').send(termRule());
      expect(res.body.textAr).toBe('معدل الفصل < 10');
    });

    it('a rule without levels applies to every level', async () => {
      const admin = await as('ADMIN');
      const res = await admin.post('/api/admin/analysis-rules').send(termRule());
      expect(res.body.levelCodes).toEqual([]);
    });

    it('refuses PROGRESS in a past-schooling rule', async () => {
      const admin = await as('ADMIN');
      const res = await admin.post('/api/admin/analysis-rules').send(
        ruleBody({ conditions: [{ metric: { kind: 'PROGRESS' }, max: { value: -2, inclusive: true } }] }),
      );
      expect(res.status).toBe(400);
    });

    it('refuses PASS_RATE on a student rule of the term analysis', async () => {
      const admin = await as('ADMIN');
      const res = await admin.post('/api/admin/analysis-rules').send(
        termRule({ conditions: [{ metric: { kind: 'PASS_RATE' }, max: { value: 50, inclusive: false } }] }),
      );
      expect(res.status).toBe(400);
    });
  });

  describe('PROGRESSIVE_ORIENTATION rules and seed', () => {
    it('seeds 16 PROGRESSIVE_ORIENTATION rules (8 MIDDLE 4AM + 8 SECONDARY 1AS) and rejects SUBJECT target', async () => {
      const { seedAnalysisRules } = await import('../src/db/seeds/analysis-rules');
      await seedAnalysisRules(t.db);
      const admin = await as('ADMIN');
      const list = await admin.get('/api/admin/analysis-rules?analysis=PROGRESSIVE_ORIENTATION');
      expect(list.status).toBe(200);
      expect(list.body).toHaveLength(16);

      const badTarget = await admin.post('/api/admin/analysis-rules').send(
        ruleBody({
          analysis: 'PROGRESSIVE_ORIENTATION',
          target: 'SUBJECT',
          conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } }],
        }),
      );
      expect(badTarget.status).toBe(400);
    });
  });
});
