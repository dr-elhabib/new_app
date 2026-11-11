import { describe, expect, it } from 'vitest';
import { resolveCurrentYear, todayInAlgiers } from './time';

describe('todayInAlgiers', () => {
  it('is already the next day at 23:30 UTC (Algiers is UTC+1)', () => {
    expect(todayInAlgiers(new Date('2026-08-31T23:30:00Z'))).toBe('2026-09-01');
  });
  it('is the same day at noon UTC', () => {
    expect(todayInAlgiers(new Date('2026-08-31T12:00:00Z'))).toBe('2026-08-31');
  });
});

describe('resolveCurrentYear', () => {
  const years = [
    { id: 1, startsOn: '2025-09-01', published: true },
    { id: 2, startsOn: '2026-09-01', published: true },
  ];

  it('is null when no year exists', () => {
    expect(resolveCurrentYear([], '2026-10-01')).toBeNull();
  });
  it('keeps last year the day before the new year starts', () => {
    expect(resolveCurrentYear(years, '2026-08-31')).toBe(1);
  });
  it('switches on the start date', () => {
    expect(resolveCurrentYear(years, '2026-09-01')).toBe(2);
  });
  it('ignores an unpublished year', () => {
    expect(resolveCurrentYear([years[0]!, { ...years[1]!, published: false }], '2026-10-01')).toBe(
      1,
    );
  });
  it('is null when the only year starts in the future', () => {
    expect(resolveCurrentYear([years[1]!], '2026-08-01')).toBeNull();
  });
});
