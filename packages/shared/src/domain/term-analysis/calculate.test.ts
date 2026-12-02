import { describe, expect, it } from 'vitest';
import type { StoredTermAverage } from '../term-average';
import { calculateTermAnalysis } from './calculate';
import type { SchoolTerm, TermAnalysisInput, TermKey } from './types';

type Student = TermAnalysisInput['students'][number];

const CURRICULUM = [
  { code: 'MATH', coefficient: 4 },
  { code: 'AR', coefficient: 5 },
];

/** One level (4AM), two classes; each student given as marks per term and optional stored averages. */
function input(
  term: TermKey,
  students: Array<Partial<Student> & { id: number; classId?: number }>,
  curriculum: Record<string, Array<{ code: string; coefficient: number }>> = { '4AM|': CURRICULUM },
): TermAnalysisInput {
  return {
    term,
    subjectNamesAr: { MATH: 'الرياضيات', AR: 'اللغة العربية' },
    classes: [
      { id: 1, code: '4AM1', levelCode: '4AM', streamCode: null },
      { id: 2, code: '4AM2', levelCode: '4AM', streamCode: null },
    ],
    curriculum,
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

/** Marks giving exactly `avg` (same mark in both subjects). */
const flat = (avg: number) => ({ MATH: avg, AR: avg });
const terms = (t: Partial<Record<SchoolTerm, number>>) =>
  Object.fromEntries(Object.entries(t).map(([k, v]) => [k, flat(v)])) as Student['marks'];
const stored = (value: number): StoredTermAverage => ({ value, source: 'IMPORTED' });

describe('calculateTermAnalysis — statistics', () => {
  it('a student with no value is excluded, never 0', () => {
    const r = calculateTermAnalysis(
      input('T1', [
        { id: 1, marks: terms({ T1: 12 }) },
        { id: 2, marks: terms({ T1: 14 }) },
        { id: 3 },
      ]),
      [],
    );
    const c1 = r.classes.find((c) => c.classId === 1)!;
    expect(c1.headcount).toBe(3);
    expect(c1.withAverage).toBe(2);
    expect(c1.average).toBe(13);
    expect(r.excluded.noAverage).toEqual([3]);
  });

  it('the official average wins and a gap above 0.05 is a mismatch', () => {
    const r = calculateTermAnalysis(
      input('T1', [{ id: 1, marks: terms({ T1: 11 }), storedAverages: { T1: stored(15) } }]),
      [],
    );
    expect(r.students[0]!.average).toBe(15);
    expect(r.students[0]!.source).toBe('IMPORTED');
    expect(r.students[0]!.mismatch).toBe(true);
    expect(r.mismatches).toEqual([{ studentId: 1, nameAr: 'تلميذ 1', official: 15, computed: 11 }]);
  });

  it('an incomplete computed average is not used', () => {
    const r = calculateTermAnalysis(input('T1', [{ id: 1, marks: { T1: { MATH: 12 } } }]), []);
    expect(r.students[0]!.average).toBeNull();
    expect(r.students[0]!.computed).toBe(12);
    expect(r.excluded.incompleteAverage).toEqual([1]);
    expect(r.excluded.noAverage).toEqual([]);
  });

  it('a class with no curriculum still uses stored averages', () => {
    const r = calculateTermAnalysis(
      input('T1', [{ id: 1, marks: terms({ T1: 9 }), storedAverages: { T1: stored(13.5) } }], {}),
      [],
    );
    expect(r.students[0]!.average).toBe(13.5);
    expect(r.students[0]!.computed).toBeNull();
    expect(r.classes.find((c) => c.classId === 1)!.average).toBe(13.5);
  });

  it('averages without marks give class stats and empty subject stats', () => {
    const r = calculateTermAnalysis(
      input('T1', [
        { id: 1, storedAverages: { T1: stored(12) } },
        { id: 2, storedAverages: { T1: stored(14) } },
      ]),
      [],
    );
    const c1 = r.classes.find((c) => c.classId === 1)!;
    expect(c1.average).toBe(13);
    expect(c1.passCount).toBe(2);
    expect(r.subjects.length).toBeGreaterThan(0);
    expect(r.subjects.every((s) => s.mean === null && s.count === 0 && s.passRate === null)).toBe(true);
  });

  it('below 10 and pass are complementary', () => {
    const r = calculateTermAnalysis(
      input('T1', [
        { id: 1, storedAverages: { T1: stored(9.99) } },
        { id: 2, storedAverages: { T1: stored(10) } },
      ]),
      [],
    );
    const e = r.establishment;
    expect(e.passCount).toBe(1);
    expect(e.below10Count).toBe(1);
    expect(e.passRate).toBe(50);
    expect(e.bands.lt_10.count).toBe(1);
    expect(e.bands['10_12'].count).toBe(1);
  });

  it('ANNUAL is the mean of three terms and null if one is missing', () => {
    const r = calculateTermAnalysis(
      input('ANNUAL', [
        { id: 1, marks: terms({ T1: 9, T2: 12, T3: 15 }) },
        { id: 2, marks: terms({ T1: 9, T2: 12 }) },
      ]),
      [],
    );
    expect(r.students.find((s) => s.studentId === 1)!.average).toBe(12);
    expect(r.students.find((s) => s.studentId === 2)!.average).toBeNull();
  });

  it('T1 and ANNUAL have no progress', () => {
    for (const term of ['T1', 'ANNUAL'] as const) {
      const r = calculateTermAnalysis(input(term, [{ id: 1, marks: terms({ T1: 9, T2: 12, T3: 15 }) }]), []);
      expect(r.progress).toBeNull();
      expect(r.students.every((s) => s.progress === null)).toBe(true);
    }
  });

  it('T2 progress lists use the threshold', () => {
    const r = calculateTermAnalysis(
      input('T2', [
        { id: 1, marks: terms({ T1: 12.5, T2: 10 }) },
        { id: 2, marks: terms({ T1: 12, T2: 11 }) },
        { id: 3, marks: terms({ T1: 10, T2: 12 }) },
      ]),
      [],
      { progressThreshold: 2 },
    );
    expect(r.progress!.declined.map((d) => [d.studentId, d.delta])).toEqual([[1, -2.5]]);
    expect(r.progress!.improved.map((d) => [d.studentId, d.delta])).toEqual([[3, 2]]);
    expect(r.students.find((s) => s.studentId === 2)!.progress).toBe(-1);
  });

  it('splits the establishment by gender and counts repeaters', () => {
    const r = calculateTermAnalysis(
      input('T1', [
        { id: 1, sex: 'M', repeating: true, storedAverages: { T1: stored(8) } },
        { id: 2, sex: 'F', storedAverages: { T1: stored(14) } },
      ]),
      [],
    );
    expect(r.establishment.repeaters).toBe(1);
    expect(r.establishment.byGender.M.average).toBe(8);
    expect(r.establishment.byGender.F.average).toBe(14);
  });

  it('ranks classes within their level and students within their class', () => {
    const r = calculateTermAnalysis(
      input('T1', [
        { id: 1, classId: 1, storedAverages: { T1: stored(10) } },
        { id: 2, classId: 2, storedAverages: { T1: stored(14) } },
        { id: 3, classId: 2, storedAverages: { T1: stored(12) } },
      ]),
      [],
    );
    expect(r.classes.find((c) => c.classId === 2)!.rankInLevel).toBe(1);
    expect(r.classes.find((c) => c.classId === 1)!.rankInLevel).toBe(2);
    const s3 = r.students.find((s) => s.studentId === 3)!;
    expect(s3.ranks).toEqual({ class: 2, level: 2, stream: null, school: 2 });
  });
});
