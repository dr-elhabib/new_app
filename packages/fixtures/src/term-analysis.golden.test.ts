import { describe, expect, it } from 'vitest';
import {
  calculateTermAnalysis,
  type GroupStats,
  type TermAnalysisInput,
  type TermKey,
} from '@oriachad/shared';
import { goldenSchool } from './golden-school';

/** The golden school as the term-analysis input; no stored official averages (computed only). */
function goldenInput(term: TermKey): TermAnalysisInput {
  const classes = goldenSchool.classes.map((c, i) => ({
    id: i + 1,
    code: c.code,
    levelCode: c.level,
    streamCode: null,
  }));
  const classId = new Map(classes.map((c) => [c.code, c.id]));
  const subjects = goldenSchool.subjects.map((s) => ({ code: s.code, coefficient: s.coefficient }));
  const marks = new Map<number, TermAnalysisInput['students'][number]['marks']>();
  for (const g of goldenSchool.grades) {
    const m = marks.get(g.studentId) ?? {};
    m[g.term] = { ...(m[g.term] ?? {}), [g.subject]: g.mark };
    marks.set(g.studentId, m);
  }
  return {
    term,
    subjectNamesAr: Object.fromEntries(goldenSchool.subjects.map((s) => [s.code, s.nameAr])),
    classes,
    curriculum: { '4AM|': subjects, '3AM|': subjects },
    students: goldenSchool.students.map((s) => ({
      id: s.id,
      nameAr: s.fullName,
      classId: classId.get(s.classCode)!,
      sex: s.sex,
      repeating: s.repeating,
      marks: marks.get(s.id) ?? {},
      storedAverages: {},
    })),
    professorClasses: [],
  };
}

const student = (r: ReturnType<typeof calculateTermAnalysis>, id: number) =>
  r.students.find((s) => s.studentId === id)!;
const bandSum = (g: GroupStats) => Object.values(g.bands).reduce((a, b) => a + b.pct, 0);

describe('term analysis on the golden school', () => {
  const t1 = calculateTermAnalysis(goldenInput('T1'), []);
  const t2 = calculateTermAnalysis(goldenInput('T2'), []);
  const annual = calculateTermAnalysis(goldenInput('ANNUAL'), []);

  it('T1: the missing MATH mark makes student 120 incomplete, never 0', () => {
    expect(student(t1, 120).average).toBeNull();
    expect(t1.excluded.incompleteAverage).toContain(120);
    expect(t1.establishment.withAverage).toBe(59);
    expect(t1.establishment.average).toBeCloseTo(11.9934, 3);
    expect(t1.establishment.below10Count).toBe(0);
  });

  it('T1: class 4AM1 statistics', () => {
    const c = t1.classes.find((x) => x.code === '4AM1')!;
    expect(c.withAverage).toBe(14);
    expect(c.average).toBeCloseTo(12.0186, 3);
  });

  it('band percentages of every group add up to 100', () => {
    for (const g of [t1.establishment, ...t1.levels, ...t1.classes]) {
      expect(bandSum(g)).toBeCloseTo(100, 2);
    }
  });

  it('T1 ties in 4AM1 share a rank and the next rank skips', () => {
    const inClass = t1.students.filter((s) => s.classId === 1 && s.average !== null);
    const tied = inClass.filter((s) => Math.abs(s.average! - 12.2609) < 0.0001);
    expect(tied).toHaveLength(2);
    expect(tied[0]!.ranks.class).toBe(tied[1]!.ranks.class);
    const below = inClass
      .filter((s) => s.average! < 12.2609 - 0.0001)
      .sort((a, b) => b.average! - a.average!)[0]!;
    expect(below.ranks.class).toBe(tied[0]!.ranks.class! + 2);
  });

  it('T2: the leaver has no value, student 120 is complete, 121 progressed', () => {
    expect(t2.excluded.noAverage).toContain(140);
    expect(student(t2, 120).average).toBeCloseTo(11.9565, 3);
    expect(student(t2, 121).progress).toBeCloseTo(0.4783, 3);
  });

  it('ANNUAL: mean of the three terms; the leaver has none', () => {
    expect(student(annual, 121).average).toBeCloseTo(12.3623, 3);
    expect(student(annual, 140).average).toBeNull();
  });

  it('T1 school-wide MATH', () => {
    const math = t1.subjects.find((s) => s.subjectCode === 'MATH' && s.levelCode === null)!;
    expect(math.count).toBe(59);
    expect(math.mean).toBeCloseTo(12.1017, 3);
    expect(math.passRate).toBeCloseTo(71.19, 1);
  });
});
