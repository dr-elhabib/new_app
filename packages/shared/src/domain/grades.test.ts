import { describe, expect, it } from 'vitest';
import { completeness } from './grades';

describe('completeness', () => {
  it('class with one subject missing for one student is 8/9', () => {
    const subjects = ['MATH', 'PHYS', 'ARAB', 'FRAN', 'ANGL', 'HIST', 'ISLM', 'EPS', 'INFO'];
    const expected = [{ classId: 1, subjects, students: 30 }];
    const present = [
      { classId: 1, subjectCode: 'MATH', count: 30 },
      { classId: 1, subjectCode: 'PHYS', count: 30 },
      { classId: 1, subjectCode: 'ARAB', count: 30 },
      { classId: 1, subjectCode: 'FRAN', count: 30 },
      { classId: 1, subjectCode: 'ANGL', count: 30 },
      { classId: 1, subjectCode: 'HIST', count: 30 },
      { classId: 1, subjectCode: 'ISLM', count: 30 },
      { classId: 1, subjectCode: 'EPS', count: 30 },
      { classId: 1, subjectCode: 'INFO', count: 29 }, // missing for 1 student
    ];

    const res = completeness(expected, present);
    expect(res).toHaveLength(1);
    expect(res[0]).toEqual({
      classId: 1,
      subjectsComplete: 8,
      subjectsTotal: 9,
      percent: 89,
      missingSubjects: ['INFO'],
    });
  });

  it('returns 0% when no subjects are expected', () => {
    const expected = [{ classId: 3, subjects: [], students: 10 }];
    const res = completeness(expected, []);
    expect(res[0]).toEqual({
      classId: 3,
      subjectsComplete: 0,
      subjectsTotal: 0,
      percent: 0,
      missingSubjects: [],
    });
  });

  it('absent counts as present', () => {
    // 25 marked + 5 absent = 30 accounted for in present count
    const subjects = ['MATH', 'ARAB'];
    const expected = [{ classId: 2, subjects, students: 30 }];
    const present = [
      { classId: 2, subjectCode: 'MATH', count: 30 },
      { classId: 2, subjectCode: 'ARAB', count: 30 },
    ];

    const res = completeness(expected, present);
    expect(res[0]).toEqual({
      classId: 2,
      subjectsComplete: 2,
      subjectsTotal: 2,
      percent: 100,
      missingSubjects: [],
    });
  });
});
