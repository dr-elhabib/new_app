import { describe, expect, it } from 'vitest';
import { defaultItemDates, isOverdue } from './programs';

const HOLIDAYS = [{ startsOn: '2025-09-02', endsOn: '2025-09-03' }];

describe('defaultItemDates', () => {
  it('default dates skip holidays and weekends', () => {
    // Mon 1 Sep; 2–3 Sep holiday; Fri/Sat 5–6 Sep weekend.
    expect(defaultItemDates('2025-09-01', 0, 3, HOLIDAYS)).toEqual({
      plannedStart: '2025-09-01',
      plannedEnd: '2025-09-07',
    });
  });

  it('offsets the start by school days and never starts on a weekend or holiday', () => {
    expect(defaultItemDates('2025-09-01', 1, 1, HOLIDAYS)).toEqual({
      plannedStart: '2025-09-04',
      plannedEnd: '2025-09-04',
    });
    // Year starting on a Friday begins on the next Sunday.
    expect(defaultItemDates('2025-09-05', 0, 1, [])).toEqual({
      plannedStart: '2025-09-07',
      plannedEnd: '2025-09-07',
    });
  });
});

describe('isOverdue', () => {
  it('overdue uses the Algiers date', () => {
    const item = { plannedEnd: '2026-11-12', status: 'IN_PROGRESS' as const };
    // 23:30 UTC on 12 Nov = 00:30 on 13 Nov in Algiers (UTC+1).
    expect(isOverdue(item, new Date('2026-11-12T23:30:00Z'))).toBe(true);
    expect(isOverdue(item, new Date('2026-11-12T22:30:00Z'))).toBe(false);
  });

  it('only open statuses can be overdue', () => {
    const now = new Date('2026-12-01T10:00:00Z');
    for (const status of ['PLANNED', 'IN_PROGRESS', 'PAUSED'] as const) {
      expect(isOverdue({ plannedEnd: '2026-11-12', status }, now)).toBe(true);
    }
    for (const status of ['DONE', 'CANCELLED', 'NOT_COMPLETED'] as const) {
      expect(isOverdue({ plannedEnd: '2026-11-12', status }, now)).toBe(false);
    }
  });
});
