import { describe, expect, it } from 'vitest';
import {
  addSchoolDays,
  ageReferenceDateForSchoolYear,
  computeAgeAtReferenceDate,
  isHoliday,
  schoolWeekOf,
  weekDates,
} from './calendar';

describe('school calendar helpers', () => {
  const yearStartsOn = '2026-09-06'; // Sunday

  it('schoolWeekOf calculates correct week number starting on Sunday', () => {
    expect(schoolWeekOf('2026-09-06', yearStartsOn)).toBe(1);
    expect(schoolWeekOf('2026-09-10', yearStartsOn)).toBe(1);
    expect(schoolWeekOf('2026-09-13', yearStartsOn)).toBe(2);
    expect(schoolWeekOf('2026-09-20', yearStartsOn)).toBe(3);
  });

  it('weekDates returns 5 school dates from Sunday to Thursday', () => {
    const dates = weekDates(1, yearStartsOn);
    expect(dates).toEqual([
      '2026-09-06',
      '2026-09-07',
      '2026-09-08',
      '2026-09-09',
      '2026-09-10',
    ]);
  });

  it('isHoliday checks if date falls within any holiday range', () => {
    const holidays = [
      { startsOn: '2026-11-01', endsOn: '2026-11-01' },
      { startsOn: '2026-12-20', endsOn: '2027-01-03' },
    ];
    expect(isHoliday('2026-11-01', holidays)).toBe(true);
    expect(isHoliday('2026-11-02', holidays)).toBe(false);
    expect(isHoliday('2026-12-25', holidays)).toBe(true);
  });

  it('addSchoolDays skips Friday, Saturday and holidays', () => {
    // 2026-10-29 is Thursday. 1 school day later is Sunday 2026-11-01
    expect(addSchoolDays('2026-10-29', 1, [])).toBe('2026-11-01');

    // With 2026-11-01 as holiday, 1 school day later is Monday 2026-11-02
    expect(
      addSchoolDays('2026-10-29', 1, [{ startsOn: '2026-11-01', endsOn: '2026-11-01' }]),
    ).toBe('2026-11-02');

    // Adding 5 school days without holidays from Sunday 2026-09-06:
    // Sun 6 (0) -> Mon 7 (1), Tue 8 (2), Wed 9 (3), Thu 10 (4), Sun 13 (5)
    expect(addSchoolDays('2026-09-06', 5, [])).toBe('2026-09-13');
  });

  it('computes age at YYYY-12-31 reference date', () => {
    const refDate = ageReferenceDateForSchoolYear(2025);
    expect(refDate).toBe('2025-12-31');
    expect(computeAgeAtReferenceDate('2009-12-31', refDate)).toBe(16);
    expect(computeAgeAtReferenceDate('2009-01-01', refDate)).toBe(16);
    expect(computeAgeAtReferenceDate('2008-12-31', refDate)).toBe(17);

    expect(ageReferenceDateForSchoolYear(2026)).toBe('2026-12-31');
    expect(computeAgeAtReferenceDate('2010-12-31', '2026-12-31')).toBe(16);
  });
});
