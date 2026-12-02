import { describe, expect, it } from 'vitest';
import { readinessBlocks } from '../past-schooling/readiness';
import { type TermAnalysisCounts, termAnalysisReadiness } from './readiness';

const ready: TermAnalysisCounts = {
  term: 'T2',
  enrolled: 60,
  studentsWithTermData: 60,
  incompleteClasses: [],
  studentsWithoutAverage: 0,
  termLocked: true,
  rules: 3,
  studentsWithPreviousTermData: 60,
  termsWithoutData: [],
  mismatches: 0,
};

const item = (counts: Partial<TermAnalysisCounts>, code: string) =>
  termAnalysisReadiness({ ...ready, ...counts }).find((i) => i.code === code)!;

describe('termAnalysisReadiness', () => {
  it('all OK when everything is there', () => {
    const items = termAnalysisReadiness(ready);
    expect(items.every((i) => i.level === 'OK')).toBe(true);
    expect(readinessBlocks(items)).toBe(false);
  });

  it('NO_ENROLLMENTS blocks', () => {
    expect(item({ enrolled: 0 }, 'NO_ENROLLMENTS')).toMatchObject({ level: 'BLOCKING', fixHref: '/data/students' });
  });

  it('NO_TERM_GRADES blocks for a term', () => {
    expect(item({ studentsWithTermData: 0 }, 'NO_TERM_GRADES')).toMatchObject({
      level: 'BLOCKING',
      fixHref: '/data/grades/import',
    });
  });

  it('INCOMPLETE_CLASSES warns and lists each class with its missing subjects', () => {
    const i = item(
      { incompleteClasses: [{ classCode: '4AM2', missingSubjectsAr: ['الرياضيات', 'اللغة العربية'] }] },
      'INCOMPLETE_CLASSES',
    );
    expect(i).toMatchObject({ level: 'WARNING', count: 1, fixHref: '/data/grades' });
    expect(i.detailAr).toEqual(['4AM2: الرياضيات، اللغة العربية']);
  });

  it('STUDENTS_WITHOUT_AVERAGE warns with the count', () => {
    expect(item({ studentsWithoutAverage: 3 }, 'STUDENTS_WITHOUT_AVERAGE')).toMatchObject({ level: 'WARNING', count: 3 });
  });

  it('TERM_NOT_LOCKED warns', () => {
    expect(item({ termLocked: false }, 'TERM_NOT_LOCKED')).toMatchObject({ level: 'WARNING', fixHref: '/data/grades' });
  });

  it('NO_RULES warns, it does not block', () => {
    expect(item({ rules: 0 }, 'NO_RULES').level).toBe('WARNING');
  });

  it('NO_PREVIOUS_TERM warns in T2 and T3', () => {
    expect(item({ studentsWithPreviousTermData: 0 }, 'NO_PREVIOUS_TERM').level).toBe('WARNING');
    expect(item({ term: 'T3', studentsWithPreviousTermData: 0 }, 'NO_PREVIOUS_TERM').level).toBe('WARNING');
  });

  it('T1 never reports NO_PREVIOUS_TERM', () => {
    expect(item({ term: 'T1', studentsWithPreviousTermData: 0 }, 'NO_PREVIOUS_TERM').level).toBe('OK');
  });

  it('ANNUAL_NEEDS_ALL_TERMS blocks the annual view and names the missing terms', () => {
    const i = item({ term: 'ANNUAL', termsWithoutData: ['T3'] }, 'ANNUAL_NEEDS_ALL_TERMS');
    expect(i).toMatchObject({ level: 'BLOCKING', detailAr: ['الفصل الثالث'] });
    expect(item({ termsWithoutData: ['T3'] }, 'ANNUAL_NEEDS_ALL_TERMS').level).toBe('OK');
  });

  it('AVERAGE_MISMATCH warns with the count', () => {
    expect(item({ mismatches: 2 }, 'AVERAGE_MISMATCH')).toMatchObject({ level: 'WARNING', count: 2 });
  });
});
