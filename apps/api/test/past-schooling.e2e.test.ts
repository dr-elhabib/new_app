import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  analysisRules,
  classes,
  diagnoses,
  enrollments,
  grades,
  professorAssignments,
  professors,
  students,
} from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';
import { LEVEL_ID } from './support/db';

/** The golden school's last-year marks (see packages/fixtures): mark = ((i*5 + s*7) % 13) + 6. */
const SUBJECTS = ['AR', 'MATH', 'FR', 'EN', 'PHY', 'SVT', 'HG', 'ISL', 'CIV'];
const mark = (i: number, s: number) => ((i * 5 + s * 7) % 13) + 6;

describe('Past schooling (2.26)', () => {
  let t: TestApp;
  let establishmentId: number;
  let currentId: number;
  let pastId: number;
  let dCore: number;
  let dMath: number;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);
    ({ currentId, pastId } = await createCurrentYear(t));
    [dCore, dMath] = (
      await t.db
        .insert(diagnoses)
        .values([
          { categoryAr: 'التحصيل', titleAr: 'تحصيل متوسط في المواد الأساسية' },
          { categoryAr: 'التحصيل', titleAr: 'صعوبات في الرياضيات' },
        ])
        .returning()
    ).map((d) => d.id) as [number, number];
  });

  async function adviser(schoolType: 'MIDDLE' | 'SECONDARY' = 'MIDDLE') {
    const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId, schoolType });
    return { agent: await loginAgent(t, user.email, password), id: user.id };
  }

  /** 30 students in 4AM1/4AM2 this year; last year in 3AM1/3AM2 with annual marks and two MATH professors. */
  async function loadGolden(adviserId: number, opts: { grades?: boolean } = {}) {
    const mk = async (yearId: number, code: string, level: string) =>
      (await t.db.insert(classes).values({ adviserId, schoolYearId: yearId, code, levelId: LEVEL_ID[level]! }).returning())[0]!.id;
    const now1 = await mk(currentId, '4AM1', '4AM');
    const now2 = await mk(currentId, '4AM2', '4AM');
    const last1 = await mk(pastId, '3AM1', '3AM');
    const last2 = await mk(pastId, '3AM2', '3AM');
    const ids: number[] = [];
    for (let i = 0; i < 30; i++) {
      const [s] = await t.db
        .insert(students)
        .values({ adviserId, fullName: `تلميذ ${120 + i}`, normalizedName: `تلميذ ${120 + i}`, birthDate: '2011-04-01', sex: 'M', status: 'ACTIVE' })
        .returning();
      ids.push(s!.id);
      await t.db.insert(enrollments).values([
        { studentId: s!.id, classId: i < 15 ? now1 : now2, schoolYearId: currentId },
        { studentId: s!.id, classId: i < 15 ? last1 : last2, schoolYearId: pastId },
      ]);
      if (opts.grades !== false) {
        await t.db.insert(grades).values(
          SUBJECTS.map((subjectCode, si) => ({
            adviserId,
            schoolYearId: pastId,
            term: 'T1',
            studentId: s!.id,
            classId: i < 15 ? last1 : last2,
            subjectCode,
            mark: String(mark(i, si)),
          })),
        );
      }
    }
    // One new student this year, no last-year data.
    const [newcomer] = await t.db
      .insert(students)
      .values({ adviserId, fullName: 'تلميذ جديد', normalizedName: 'تلميذ جديد', birthDate: '2011-04-01', sex: 'F', status: 'ACTIVE' })
      .returning();
    await t.db.insert(enrollments).values({ studentId: newcomer!.id, classId: now1, schoolYearId: currentId });

    const [pa, pb] = await t.db
      .insert(professors)
      .values([
        { adviserId, fullName: 'أستاذ الرياضيات أ', normalizedName: 'أستاذ الرياضيات أ', subjectCode: 'MATH' },
        { adviserId, fullName: 'أستاذ الرياضيات ب', normalizedName: 'أستاذ الرياضيات ب', subjectCode: 'MATH' },
      ])
      .returning();
    await t.db.insert(professorAssignments).values([
      { professorId: pa!.id, classId: last1, subjectCode: 'MATH', schoolYearId: pastId },
      { professorId: pb!.id, classId: last2, subjectCode: 'MATH', schoolYearId: pastId },
    ]);
    return { ids, newcomer: newcomer!.id };
  }

  const band = (subject: string) => ({
    metric: { kind: 'SUBJECT_AVERAGE' as const, subject },
    min: { value: 10, inclusive: false },
    max: { value: 14, inclusive: true },
  });

  async function rules() {
    const rows: Array<typeof analysisRules.$inferInsert> = [
        { analysis: 'PAST_SCHOOLING', schoolType: 'MIDDLE', target: 'STUDENT', combine: 'OR', conditions: [band('MATH'), band('AR')], diagnosisId: dCore, proposeGroup: true },
        { analysis: 'PAST_SCHOOLING', schoolType: 'ALL', target: 'PROFESSOR', combine: 'OR', conditions: [{ metric: { kind: 'SUBJECT_AVERAGE' as const, subject: 'MATH' }, max: { value: 12.3, inclusive: false } }], diagnosisId: dMath, proposeGroup: false },
        { analysis: 'PAST_SCHOOLING', schoolType: 'SECONDARY', target: 'STUDENT', combine: 'OR', conditions: [band('FR')], diagnosisId: dMath, proposeGroup: true },
    ];
    const inserted = await t.db.insert(analysisRules).values(rows).returning();
    return inserted.map((r) => r.id) as [number, number, number];
  }

  it('matches the golden calculation, grouped by diagnosis; secondary-only rules are not used', async () => {
    const { agent, id } = await adviser('MIDDLE');
    const { newcomer } = await loadGolden(id);
    const [studentRule, , secondaryRule] = await rules();

    const res = await agent.get('/api/analyses/past-schooling?run=true');
    expect(res.status).toBe(200);
    expect(res.body.readiness.every((r: { level: string }) => r.level !== 'BLOCKING')).toBe(true);
    expect(res.body.readiness).toContainEqual(expect.objectContaining({ code: 'STUDENTS_WITHOUT_LAST_YEAR_DATA', count: 1 }));

    const findings = res.body.result.findings as Array<{ ruleId: number; target: { kind: string; labelAr: string } }>;
    expect(findings.filter((f) => f.ruleId === studentRule)).toHaveLength(18);
    expect(findings.filter((f) => f.target.kind === 'PROFESSOR').map((f) => f.target.labelAr)).toEqual(['أستاذ الرياضيات ب']);
    expect(findings.some((f) => f.ruleId === secondaryRule)).toBe(false);
    expect(res.body.result.noData.studentIds).toEqual([newcomer]);
    expect(res.body.result.byDiagnosis.map((d: { diagnosis: { id: number } }) => d.diagnosis.id).sort()).toEqual([dCore, dMath].sort());
    expect(res.body.computedAt).toBeTruthy();

    // Saved results (3.4): a plain GET serves the stored run without recomputing (same timestamp).
    const cached = await agent.get('/api/analyses/past-schooling');
    expect(cached.body.result.findings).toHaveLength(res.body.result.findings.length);
    expect(cached.body.computedAt).toBe(res.body.computedAt);
  });

  it('a plain GET before any run returns no result; running then caches it', async () => {
    const { agent, id } = await adviser('MIDDLE');
    await loadGolden(id);
    await rules();

    const first = await agent.get('/api/analyses/past-schooling');
    expect(first.status).toBe(200);
    expect(first.body.result).toBeNull();
    expect(first.body.computedAt ?? null).toBeNull();

    await agent.get('/api/analyses/past-schooling?run=true');
    const after = await agent.get('/api/analyses/past-schooling');
    expect(after.body.result).not.toBeNull();
    expect(after.body.computedAt).toBeTruthy();
  });

  it('no last-year grades → 200 with NO_LAST_YEAR_GRADES blocking and result null', async () => {
    const { agent, id } = await adviser();
    await loadGolden(id, { grades: false });
    await rules();
    const res = await agent.get('/api/analyses/past-schooling');
    expect(res.status).toBe(200);
    expect(res.body.result).toBeNull();
    expect(res.body.readiness).toContainEqual(expect.objectContaining({ code: 'NO_LAST_YEAR_GRADES', level: 'BLOCKING' }));
  });

  it('past-year scope → history only, no recalculation', async () => {
    const { agent, id } = await adviser();
    await loadGolden(id);
    await rules();
    const res = await agent.get('/api/analyses/past-schooling').set('x-school-year', String(pastId));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ readiness: [{ code: 'PAST_YEAR_HISTORY_ONLY', level: 'OK' }], result: null });
  });

  it('accepting a proposed group twice returns the same group, with the diagnosis set', async () => {
    const { agent, id } = await adviser();
    await loadGolden(id);
    const [studentRule, professorRule] = await rules();
    const first = await agent.post('/api/analyses/past-schooling/groups').send({ ruleId: studentRule });
    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({ diagnosisId: dCore, membersCount: 18, source: 'ANALYSIS' });
    const again = await agent.post('/api/analyses/past-schooling/groups').send({ ruleId: studentRule });
    expect(again.body.id).toBe(first.body.id);
    expect((await agent.post('/api/analyses/past-schooling/groups').send({ ruleId: professorRule })).status).toBe(404);
  });

  it('planning an interview from a finding pre-fills the diagnosis', async () => {
    const { agent, id } = await adviser();
    const { ids } = await loadGolden(id);
    const [studentRule] = await rules();
    const res = await agent.post('/api/analyses/past-schooling/interviews').send({ ruleId: studentRule, studentId: ids[0] });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ studentId: ids[0], diagnosisSnapshot: { id: dCore, titleAr: 'تحصيل متوسط في المواد الأساسية' } });
    // Student 122 (index 2) does not match the rule.
    const notMatched = await agent.post('/api/analyses/past-schooling/interviews').send({ ruleId: studentRule, studentId: ids[2] });
    expect(notMatched.status).toBe(404);
  });

  it('owner isolation: another adviser sees none of these students', async () => {
    const a = await adviser();
    const b = await adviser();
    const { ids } = await loadGolden(a.id);
    const [studentRule] = await rules();
    const res = await b.agent.get('/api/analyses/past-schooling');
    expect(res.body.result).toBeNull();
    expect((await b.agent.post('/api/analyses/past-schooling/interviews').send({ ruleId: studentRule, studentId: ids[0] })).status).toBe(404);
  });
});
