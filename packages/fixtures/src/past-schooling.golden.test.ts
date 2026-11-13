import { describe, expect, it } from 'vitest';
import {
  calculatePastSchooling,
  type DiagnosisSnapshot,
  type PastSchoolingInput,
  type ResolvedRule,
} from '@oriachad/shared';
import { goldenSchool } from './golden-school';

const diagnosis = (id: number, titleAr: string): DiagnosisSnapshot => ({
  id,
  version: 1,
  titleAr,
  categoryAr: 'دراسي',
  supports: [],
});
const D_CORE = diagnosis(1, 'صعوبات متوسطة في المواد الأساسية');
const D_MATH = diagnosis(2, 'صعوبات في الرياضيات');
const D_CLASS = diagnosis(3, 'قسم بمستوى ضعيف');

const band = (subject: string, min: number, max: number) => ({
  metric: { kind: 'SUBJECT_AVERAGE' as const, subject },
  min: { value: min, inclusive: false },
  max: { value: max, inclusive: true },
});
const below = (subject: string | null, max: number) => ({
  metric: subject
    ? { kind: 'SUBJECT_AVERAGE' as const, subject }
    : { kind: 'GENERAL_AVERAGE' as const },
  max: { value: max, inclusive: false },
});

/** The golden school as the service would load it: this year's classes, last year's annual marks. */
function goldenInput(): PastSchoolingInput {
  const classIds = new Map(goldenSchool.classes.map((c, i) => [c.code, i + 1]));
  const marks = new Map<number, Record<string, number>>();
  for (const g of goldenSchool.lastYearGrades) {
    marks.set(g.studentId, { ...(marks.get(g.studentId) ?? {}), [g.subject]: g.mark });
  }
  const lastYearClass = new Map(goldenSchool.lastYearEnrollments.map((e) => [e.studentId, e.classCode]));
  return {
    subjectNamesAr: Object.fromEntries(goldenSchool.subjects.map((s) => [s.code, s.nameAr])),
    classes: goldenSchool.classes.map((c) => ({
      id: classIds.get(c.code)!,
      code: c.code,
      level: c.level,
      stream: null,
    })),
    students: goldenSchool.students.map((s) => ({
      id: s.id,
      nameAr: s.fullName,
      classId: classIds.get(s.classCode)!,
      marks: marks.get(s.id) ?? {},
    })),
    professorClasses: goldenSchool.lastYearAssignments.map((a, i) => ({
      professorId: i + 1,
      nameAr: a.fullName,
      subjectCode: a.subject,
      studentIds: [...lastYearClass].filter(([, code]) => code === a.classCode).map(([id]) => id),
    })),
  };
}

const rule = (over: Partial<ResolvedRule> & Pick<ResolvedRule, 'id' | 'target' | 'conditions' | 'diagnosis'>): ResolvedRule => ({
  combine: 'OR',
  proposeGroup: false,
  ...over,
});

const studentIds = (r: ReturnType<typeof calculatePastSchooling>, ruleId: number) =>
  r.findings
    .filter((f) => f.ruleId === ruleId && f.target.kind === 'STUDENT')
    .map((f) => f.target.id)
    .sort((a, b) => Number(a) - Number(b));

describe('calculatePastSchooling', () => {
  it('bug 1: student, class and level findings fire', () => {
    const r = calculatePastSchooling(goldenInput(), [
      rule({ id: 1, target: 'STUDENT', conditions: [band('MATH', 10, 14), band('AR', 10, 14)], diagnosis: D_CORE }),
      rule({ id: 2, target: 'CLASS', conditions: [below(null, 12)], diagnosis: D_CLASS }),
      rule({ id: 3, target: 'LEVEL', conditions: [below(null, 12)], diagnosis: D_CLASS }),
    ]);
    // Hand-checked: MATH or AR in ]10, 14] (e.g. 121: MATH 18, AR 11 → in; 122: MATH 10, AR 16 → out).
    expect(studentIds(r, 1)).toEqual([120, 121, 124, 125, 128, 129, 130, 132, 133, 134, 137, 138, 141, 142, 143, 145, 146, 147]);
    // Mean of general averages: 4AM1 11.90 (< 12), 4AM2 12.07 (not).
    expect(r.findings.filter((f) => f.ruleId === 2).map((f) => f.target.labelAr)).toEqual(['4AM1']);
    // Level 4AM: 11.99 (< 12); 3AM has no last-year data → no finding.
    expect(r.findings.filter((f) => f.ruleId === 3).map((f) => f.target.labelAr)).toEqual(['4AM']);
  });

  it('stream findings use the stream of this year’s classes', () => {
    const input: PastSchoolingInput = {
      subjectNamesAr: {},
      classes: [
        { id: 1, code: '2AS1', level: '2AS', stream: 'SCI' },
        { id: 2, code: '2AS2', level: '2AS', stream: 'LET' },
      ],
      students: [
        { id: 1, nameAr: 'أ', classId: 1, marks: { MATH: 8 } },
        { id: 2, nameAr: 'ب', classId: 2, marks: { MATH: 15 } },
      ],
      professorClasses: [],
    };
    const r = calculatePastSchooling(input, [
      rule({ id: 1, target: 'STREAM', conditions: [below('MATH', 10)], diagnosis: D_MATH }),
    ]);
    expect(r.findings.map((f) => f.target)).toEqual([{ kind: 'STREAM', id: 'SCI', labelAr: 'SCI' }]);
  });

  it('bug 2: two MATH professors get different findings', () => {
    // MATH means of their own classes: A 12.47 (3AM1), B 12.07 (3AM2).
    const r = calculatePastSchooling(goldenInput(), [
      rule({ id: 1, target: 'PROFESSOR', conditions: [below('MATH', 12.3)], diagnosis: D_MATH }),
    ]);
    expect(r.findings.map((f) => f.target.labelAr)).toEqual(['أستاذ الرياضيات ب']);
  });

  it('bug 3: two rules propose two groups; one rule never merges with another', () => {
    const r = calculatePastSchooling(goldenInput(), [
      rule({ id: 1, target: 'STUDENT', conditions: [below('MATH', 10)], diagnosis: D_MATH, proposeGroup: true }),
      rule({ id: 2, target: 'STUDENT', conditions: [below('AR', 10)], diagnosis: D_CORE, proposeGroup: true }),
    ]);
    expect(r.proposedGroups.map((g) => g.ruleId)).toEqual([1, 2]);
    expect(r.proposedGroups[0]).toMatchObject({ diagnosisId: 2, nameAr: 'صعوبات في الرياضيات' });
    expect(r.proposedGroups[0]!.studentIds).toEqual([124, 127, 129, 132, 137, 140, 142, 145]);
    expect(r.proposedGroups[1]!.studentIds).not.toEqual(r.proposedGroups[0]!.studentIds);
  });

  it('every finding carries its diagnosis snapshot and why line', () => {
    const r = calculatePastSchooling(goldenInput(), [
      rule({ id: 1, target: 'STUDENT', conditions: [band('MATH', 10, 14), band('AR', 10, 14)], diagnosis: D_CORE }),
    ]);
    const f = r.findings.find((x) => x.target.id === 121)!;
    expect(f.diagnosis).toEqual(D_CORE);
    expect(f.whyAr).toContain('اللغة العربية 11.00 ✓');
    expect(f.whyAr).toContain('الرياضيات 18.00 ✗');
  });

  it('two rules on one diagnosis list the student once under it, with both why lines', () => {
    const r = calculatePastSchooling(goldenInput(), [
      rule({ id: 1, target: 'STUDENT', conditions: [below('MATH', 10)], diagnosis: D_MATH }),
      rule({ id: 2, target: 'STUDENT', conditions: [below('MATH', 8)], diagnosis: D_MATH }),
    ]);
    const group = r.byDiagnosis.find((d) => d.diagnosis.id === 2)!;
    const s129 = group.students.filter((s) => s.studentId === 129); // MATH 6: both rules
    expect(s129).toHaveLength(1);
    expect(s129[0]!.whyAr).toHaveLength(2);
  });

  it('a student with no last-year marks is "no data", never 0', () => {
    const r = calculatePastSchooling(goldenInput(), [
      rule({ id: 1, target: 'STUDENT', conditions: [below('MATH', 10)], diagnosis: D_MATH }),
    ]);
    expect(r.noData.studentIds).toHaveLength(30); // 150..179 have no marks last year
    expect(r.noData.studentIds).toContain(150);
    expect(studentIds(r, 1)).not.toContain(150);
  });
});
