import { describe, expect, it } from 'vitest';
import { pastSchoolingReadiness, readinessBlocks } from './readiness';

const ready = {
  hasPreviousYear: true,
  currentStudents: 60,
  lastYearGrades: 270,
  studentsWithoutData: 0,
  professorAssignments: 2,
  rules: 3,
};

describe('pastSchoolingReadiness', () => {
  it('all OK when everything is there', () => {
    const items = pastSchoolingReadiness(ready);
    expect(items.every((i) => i.level === 'OK')).toBe(true);
    expect(readinessBlocks(items)).toBe(false);
  });

  it('blocks without a previous year, current students, last-year grades or rules', () => {
    for (const over of [
      { hasPreviousYear: false },
      { currentStudents: 0 },
      { lastYearGrades: 0 },
      { rules: 0 },
    ]) {
      expect(readinessBlocks(pastSchoolingReadiness({ ...ready, ...over }))).toBe(true);
    }
    expect(pastSchoolingReadiness({ ...ready, lastYearGrades: 0 })).toContainEqual(
      expect.objectContaining({ code: 'NO_LAST_YEAR_GRADES', level: 'BLOCKING', fixHref: '/grades/import?year=previous&term=ANNUAL' }),
    );
  });

  it('warns about students without data and missing professor assignments', () => {
    const items = pastSchoolingReadiness({ ...ready, studentsWithoutData: 30, professorAssignments: 0 });
    expect(items).toContainEqual(expect.objectContaining({ code: 'STUDENTS_WITHOUT_LAST_YEAR_DATA', level: 'WARNING', count: 30 }));
    expect(items).toContainEqual(expect.objectContaining({ code: 'NO_PROFESSOR_ASSIGNMENTS_LAST_YEAR', level: 'WARNING' }));
    expect(readinessBlocks(items)).toBe(false);
  });
});
