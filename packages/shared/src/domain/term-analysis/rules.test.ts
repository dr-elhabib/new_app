import { describe, expect, it } from 'vitest';
import type { DiagnosisSnapshot } from '../../schemas/casework';
import type { Condition } from '../conditions';
import type { ResolvedRule, RuleTarget } from '../findings';
import { calculateTermAnalysis } from './calculate';
import type { TermAnalysisInput, TermKey } from './types';

type Student = TermAnalysisInput['students'][number];

const diagnosis = (id: number, titleAr: string): DiagnosisSnapshot => ({
  id,
  version: 1,
  titleAr,
  categoryAr: 'دراسي',
  supports: [],
});

let nextRuleId = 1;
function rule(
  target: RuleTarget,
  conditions: Condition[],
  extra: Partial<ResolvedRule> = {},
): ResolvedRule {
  return {
    id: nextRuleId++,
    target,
    combine: 'AND',
    conditions,
    proposeGroup: false,
    diagnosis: diagnosis(1, 'صعوبات في الرياضيات'),
    ...extra,
  };
}

const below = (metric: Condition['metric'], value: number, inclusive = false): Condition => ({
  metric,
  max: { value, inclusive },
});

/** 4AM1 (id 1), 4AM2 (id 2) and 3AM1 (id 3); one subject curriculum per level. */
function input(term: TermKey, students: Array<Partial<Student> & { id: number }>): TermAnalysisInput {
  const curriculum = [
    { code: 'MATH', coefficient: 4 },
    { code: 'AR', coefficient: 5 },
  ];
  return {
    term,
    subjectNamesAr: { MATH: 'الرياضيات', AR: 'اللغة العربية' },
    classes: [
      { id: 1, code: '4AM1', levelCode: '4AM', streamCode: null },
      { id: 2, code: '4AM2', levelCode: '4AM', streamCode: null },
      { id: 3, code: '3AM1', levelCode: '3AM', streamCode: null },
    ],
    curriculum: { '4AM|': curriculum, '3AM|': curriculum },
    students: students.map((s) => ({
      nameAr: `تلميذ ${s.id}`,
      classId: 1,
      sex: 'M',
      repeating: false,
      marks: {},
      storedAverages: {},
      ...s,
    })),
    professorClasses: [],
  };
}

const avg = (value: number) => ({ value, source: 'IMPORTED' as const });

describe('term-analysis diagnosis rules', () => {
  it('a student rule on the term average and a subject explains itself', () => {
    const r = calculateTermAnalysis(
      input('T1', [{ id: 1, marks: { T1: { MATH: 6, AR: 10 } }, storedAverages: { T1: avg(8.4) } }]),
      [rule('STUDENT', [below({ kind: 'GENERAL_AVERAGE' }, 10), below({ kind: 'SUBJECT_AVERAGE', subject: 'MATH' }, 8)])],
    );
    expect(r.findings).toHaveLength(1);
    expect(r.findings[0]!.target).toEqual({ kind: 'STUDENT', id: 1, labelAr: 'تلميذ 1' });
    expect(r.findings[0]!.whyAr).toBe('معدل الفصل 8.40 ✓ (معدل الفصل < 10) و الرياضيات 6.00 ✓ (الرياضيات < 8)');
    expect(r.byDiagnosis[0]!.students.map((s) => s.studentId)).toEqual([1]);
  });

  it('a class pass-rate rule', () => {
    const r = calculateTermAnalysis(
      input('T1', [
        { id: 1, storedAverages: { T1: avg(12) } },
        { id: 2, storedAverages: { T1: avg(8) } },
        { id: 3, storedAverages: { T1: avg(7) } },
        { id: 4, storedAverages: { T1: avg(9) } },
      ]),
      [rule('CLASS', [below({ kind: 'PASS_RATE' }, 50)])],
    );
    expect(r.findings.map((f) => [f.target.kind, f.target.id, f.values[0]!.value])).toEqual([['CLASS', 1, 25]]);
  });

  it('a progress rule in T2 matches a drop; in T1 it is unknown', () => {
    const students = [
      { id: 1, storedAverages: { T1: avg(12), T2: avg(9) } },
      { id: 2, storedAverages: { T1: avg(12), T2: avg(11.5) } },
    ];
    const drop = rule('STUDENT', [below({ kind: 'PROGRESS' }, -2, true)]);
    const t2 = calculateTermAnalysis(input('T2', students), [drop]);
    expect(t2.findings.map((f) => f.target.id)).toEqual([1]);
    expect(t2.findings[0]!.whyAr).toBe('تطور معدل الفصل -3.00 ✓ (تطور معدل الفصل ≤ -2)');
    expect(calculateTermAnalysis(input('T1', students), [drop]).findings).toEqual([]);
  });

  it('pass rate on a class with no averages is unknown, no finding', () => {
    const r = calculateTermAnalysis(
      input('T1', [{ id: 1, classId: 2 }]),
      [rule('CLASS', [below({ kind: 'PASS_RATE' }, 50)])],
    );
    expect(r.findings).toEqual([]);
  });

  it('levelCodes limits the rule', () => {
    const r = calculateTermAnalysis(
      input('T1', [
        { id: 1, classId: 1, storedAverages: { T1: avg(8) } },
        { id: 2, classId: 3, storedAverages: { T1: avg(8) } },
      ]),
      [
        rule('STUDENT', [below({ kind: 'GENERAL_AVERAGE' }, 10)], { levelCodes: ['4AM'] }),
        rule('LEVEL', [below({ kind: 'GENERAL_AVERAGE' }, 10)], { levelCodes: ['4AM'] }),
      ],
    );
    expect(r.findings.map((f) => [f.target.kind, f.target.id])).toEqual([
      ['STUDENT', 1],
      ['LEVEL', '4AM'],
    ]);
  });

  it('two group rules give two groups', () => {
    const students = [
      { id: 1, storedAverages: { T1: avg(8) } },
      { id: 2, storedAverages: { T1: avg(9) } },
    ];
    const a = rule('STUDENT', [below({ kind: 'GENERAL_AVERAGE' }, 10)], { proposeGroup: true });
    const b = rule('STUDENT', [below({ kind: 'GENERAL_AVERAGE' }, 8.5)], {
      proposeGroup: true,
      diagnosis: diagnosis(2, 'صعوبات حادة'),
    });
    const r = calculateTermAnalysis(input('T1', students), [a, b]);
    expect(r.proposedGroups).toEqual([
      { ruleId: a.id, nameAr: 'صعوبات في الرياضيات', diagnosisId: 1, studentIds: [1, 2] },
      { ruleId: b.id, nameAr: 'صعوبات حادة', diagnosisId: 2, studentIds: [1] },
    ]);
  });

  it('a professor rule uses only their classes and subject', () => {
    const base = input('T1', [
      { id: 1, classId: 1, marks: { T1: { MATH: 6, AR: 6 } } },
      { id: 2, classId: 2, marks: { T1: { MATH: 18, AR: 6 } } },
    ]);
    const r = calculateTermAnalysis(
      {
        ...base,
        professorClasses: [
          { professorId: 7, nameAr: 'أستاذ الرياضيات', subjectCode: 'MATH', classIds: [2] },
          { professorId: 8, nameAr: 'أستاذة العربية', subjectCode: 'AR', classIds: [1] },
        ],
      },
      [rule('PROFESSOR', [below({ kind: 'SUBJECT_AVERAGE', subject: 'MATH' }, 10)])],
    );
    // Professor 7 teaches MATH in class 2 (mean 18): no finding. Professor 8's subject has no condition.
    expect(r.findings).toEqual([]);
  });

  it('a subject rule is judged on the school-wide mean of each subject it names', () => {
    const r = calculateTermAnalysis(
      input('T1', [
        { id: 1, marks: { T1: { MATH: 6, AR: 14 } } },
        { id: 2, marks: { T1: { MATH: 8, AR: 12 } } },
      ]),
      [rule('SUBJECT', [below({ kind: 'SUBJECT_AVERAGE', subject: 'MATH' }, 10), below({ kind: 'SUBJECT_AVERAGE', subject: 'AR' }, 10)])],
    );
    expect(r.findings.map((f) => [f.target.kind, f.target.id, f.target.labelAr])).toEqual([
      ['SUBJECT', 'MATH', 'الرياضيات'],
    ]);
  });
});
