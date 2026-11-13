import { normalizeName } from '@oriachad/shared';
import { describe, expect, it } from 'vitest';
import { goldenSchool, type SpecialTag } from './golden-school';

describe('goldenSchool fixture', () => {
  it('has 60 students in 4 classes of 15 students each', () => {
    expect(goldenSchool.students).toHaveLength(60);
    expect(goldenSchool.classes).toHaveLength(4);

    for (const cls of goldenSchool.classes) {
      const classStudents = goldenSchool.students.filter((s) => s.classCode === cls.code);
      expect(classStudents).toHaveLength(15);
    }
  });

  it('has student ids ranging from 120 to 179', () => {
    const ids = goldenSchool.students.map((s) => s.id);
    expect(Math.min(...ids)).toBe(120);
    expect(Math.max(...ids)).toBe(179);
    expect(new Set(ids).size).toBe(60);
  });

  it('has exact expected missing marks and valid ranges for all marks', () => {
    // Check missing mark for id 120
    const m120MathT1 = goldenSchool.grades.find(
      (g) => g.studentId === 120 && g.subject === 'MATH' && g.term === 'T1',
    );
    expect(m120MathT1).toBeUndefined();

    // Check leaver id 140 has only T1
    const m140T2T3 = goldenSchool.grades.filter(
      (g) => g.studentId === 140 && (g.term === 'T2' || g.term === 'T3'),
    );
    expect(m140T2T3).toHaveLength(0);

    const m140T1 = goldenSchool.grades.filter((g) => g.studentId === 140 && g.term === 'T1');
    expect(m140T1).toHaveLength(9);

    // Every other student has 9 * 3 = 27 marks
    for (const student of goldenSchool.students) {
      if (student.id === 120) {
        const studentGrades = goldenSchool.grades.filter((g) => g.studentId === 120);
        expect(studentGrades).toHaveLength(26);
      } else if (student.id === 140) {
        const studentGrades = goldenSchool.grades.filter((g) => g.studentId === 140);
        expect(studentGrades).toHaveLength(9);
      } else {
        const studentGrades = goldenSchool.grades.filter((g) => g.studentId === student.id);
        expect(studentGrades).toHaveLength(27);
      }
    }

    // All marks in 6..18
    for (const g of goldenSchool.grades) {
      expect(g.mark).toBeGreaterThanOrEqual(6);
      expect(g.mark).toBeLessThanOrEqual(18);
    }
    for (const g of goldenSchool.lastYearGrades) {
      expect(g.mark).toBeGreaterThanOrEqual(6);
      expect(g.mark).toBeLessThanOrEqual(18);
    }
  });

  it('twins have the same normalizeName and different birth dates', () => {
    const twinA = goldenSchool.students.find((s) => s.tag === 'TWIN_A');
    const twinB = goldenSchool.students.find((s) => s.tag === 'TWIN_B');

    expect(twinA).toBeDefined();
    expect(twinB).toBeDefined();
    expect(normalizeName(twinA!.fullName)).toBe(normalizeName(twinB!.fullName));
    expect(twinA!.birthDate).not.toBe(twinB!.birthDate);
  });

  it('has 29 wishes for 4AM students (id 122 has none)', () => {
    expect(goldenSchool.wishes).toHaveLength(29);
    const wish122 = goldenSchool.wishes.find((w) => w.studentId === 122);
    expect(wish122).toBeUndefined();
  });

  it('each special tag appears exactly once', () => {
    const expectedTags: SpecialTag[] = [
      'MISSING_MARK',
      'REPEATER',
      'LEAVER',
      'TWIN_A',
      'TWIN_B',
      'ALEF_VARIANT',
      'AGE_EDGE',
    ];

    for (const tag of expectedTags) {
      const matched = goldenSchool.students.filter((s) => s.tag === tag);
      expect(matched).toHaveLength(1);
    }
  });

  it('places every 4AM student in one of two last-year classes, each with its own MATH professor', () => {
    const byClass = new Map<string, number[]>();
    for (const e of goldenSchool.lastYearEnrollments) {
      byClass.set(e.classCode, [...(byClass.get(e.classCode) ?? []), e.studentId]);
    }
    expect(byClass.get('3AM1')).toHaveLength(15);
    expect(byClass.get('3AM2')).toHaveLength(15);
    expect(goldenSchool.lastYearAssignments.map((a) => `${a.professorKey}:${a.classCode}`)).toEqual([
      'MATH_A:3AM1',
      'MATH_B:3AM2',
    ]);
  });
});
