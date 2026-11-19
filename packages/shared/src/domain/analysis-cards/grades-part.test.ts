import { describe, expect, it } from 'vitest';
import type {
  AggregatedGradesData,
  CardComputeInput,
  StudentGradesData,
  SubjectGradesData,
} from '../../schemas/analysis-cards';
import { gradesPart } from './grades-part';

const cls = (id: number) => ({
  id,
  label: `2AS${id}`,
  levelId: 10,
  levelLabel: '2AS',
  specialtyId: 5,
  specialtyLabel: 'Sciences',
  isSecondary: true,
});

const input: CardComputeInput = {
  subjectNamesAr: { MATH: 'الرياضيات', PHYS: 'الفيزياء' },
  classes: [cls(1), cls(2), cls(3)], // class 3 has no students
  students: [
    {
      id: 1,
      nameAr: 'a',
      classId: 1,
      marksByTerm: {
        T1: { MATH: 10, PHYS: 8 },
        T2: { MATH: 14, PHYS: 12 },
        T3: { MATH: null, PHYS: null },
      },
    },
    {
      id: 2,
      nameAr: 'b',
      classId: 1,
      marksByTerm: {
        T1: { MATH: null, PHYS: null },
        T2: { MATH: null, PHYS: null },
        T3: { MATH: null, PHYS: null },
      },
    },
    {
      id: 3,
      nameAr: 'c',
      classId: 2,
      marksByTerm: {
        T1: { MATH: 18, PHYS: null },
        T2: { MATH: 20, PHYS: null },
        T3: { MATH: null, PHYS: null },
      },
    },
    {
      id: 4,
      nameAr: 'd',
      classId: 2,
      marksByTerm: {
        T1: { MATH: 6, PHYS: 10 },
        T2: { MATH: 8, PHYS: 10 },
        T3: { MATH: null, PHYS: null },
      },
    },
  ],
  findings: [],
};

const out = gradesPart.produce(input);
const agg = (p: { data: unknown } | undefined) => p?.data as AggregatedGradesData;
const sub = (d: AggregatedGradesData, code: string) => d.subjects.find((s) => s.subjectCode === code)!;

describe('gradesPart', () => {
  it('declares metadata', () => {
    expect(gradesPart.key).toBe('GRADES');
    expect(gradesPart.order).toBe(1);
    expect(gradesPart.scopes).toHaveLength(6);
  });

  it('student: all-absent student has null general and subject averages', () => {
    const d = out.students![2].data as StudentGradesData;
    expect(d.generalAverage).toBeNull();
    expect(d.subjects.every((s) => s.average === null)).toBe(true);
    const s1 = out.students![1].data as StudentGradesData;
    expect(s1.generalAverage).toBe(11);
    const math = s1.subjects.find((s) => s.subjectCode === 'MATH')!;
    expect(math.marks).toEqual({ T1: 10, T2: 14, T3: null });
    expect(math.average).toBe(12);
    // missing subject: student 3 has no PHYS marks
    const s3 = out.students![3].data as StudentGradesData;
    expect(s3.generalAverage).toBe(19);
    expect(s3.subjects.find((s) => s.subjectCode === 'PHYS')!.average).toBeNull();
  });

  it('class aggregates', () => {
    const c1 = agg(out.classes![1]);
    expect(c1.totalStudents).toBe(2);
    expect(c1.achieversCount).toBe(1);
    expect(c1.overallAverage).toBe(11);
    expect(sub(c1, 'MATH').subjectAverage).toBe(12);
    expect(sub(c1, 'MATH').bands['10_12']).toEqual({ count: 1, pct: 100 });
    expect(sub(c1, 'PHYS').bands.lt_10).toEqual({ count: 1, pct: 100 });

    const c2 = agg(out.classes![2]);
    expect(c2.overallAverage).toBeCloseTo(13.75);
    expect(c2.achieversCount).toBe(1);
    expect(sub(c2, 'MATH').bands['18_20']).toEqual({ count: 1, pct: 50 });
    expect(sub(c2, 'MATH').bands.lt_10).toEqual({ count: 1, pct: 50 });
    // pct over students having the subject only
    expect(sub(c2, 'PHYS').bands.lt_10).toEqual({ count: 1, pct: 100 });
  });

  it('empty class: null average, zero bands, no NaN', () => {
    const c3 = agg(out.classes![3]);
    expect(c3.totalStudents).toBe(0);
    expect(c3.overallAverage).toBeNull();
    expect(c3.achieversCount).toBe(0);
    for (const s of c3.subjects) {
      expect(s.subjectAverage).toBeNull();
      for (const b of Object.values(s.bands)) expect(b).toEqual({ count: 0, pct: 0 });
    }
  });

  it('level / specialty keyed by id, establishment single', () => {
    expect(Object.keys(out.levels!)).toEqual(['10']);
    expect(Object.keys(out.specialties!)).toEqual(['5']);
    const lv = agg(out.levels![10]);
    expect(lv.totalStudents).toBe(4);
    expect(lv.achieversCount).toBe(2);
    expect(lv.overallAverage).toBeCloseTo((11 + 19 + 8.5) / 3);
    expect(sub(lv, 'MATH').subjectAverage).toBeCloseTo((12 + 19 + 7) / 3);
    expect(agg(out.specialties![5])).toEqual(lv);
    expect(agg(out.establishment)).toEqual(lv);
  });

  it('specialty skips non-secondary classes', () => {
    const r = gradesPart.produce({
      ...input,
      classes: [{ ...cls(1), isSecondary: false }, cls(2)],
    });
    expect(agg(r.specialties![5]).totalStudents).toBe(2);
  });

  it('subject scope: per-class breakdown', () => {
    const m = out.subjects!.MATH.data as SubjectGradesData;
    expect(m.nameAr).toBe('الرياضيات');
    expect(m.classes.map((c) => c.classId)).toEqual([1, 2, 3]);
    expect(m.classes[0]).toMatchObject({ classLabel: '2AS1', levelLabel: '2AS', studentCount: 1, average: 12 });
    expect(m.classes[1].average).toBe(13);
    expect(m.classes[2]).toMatchObject({ studentCount: 0, average: null });
    const p = out.subjects!.PHYS.data as SubjectGradesData;
    expect(p.classes[1].studentCount).toBe(1);
  });
});
