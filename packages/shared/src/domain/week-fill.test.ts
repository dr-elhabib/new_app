import { describe, expect, it } from 'vitest';
import type { SchoolSlot } from './calendar';
import { autoFill, type WeekFillItem } from './week-fill';

// School week of Sun 2026-01-11 .. Thu 2026-01-15.
const DATES = ['2026-01-11', '2026-01-12', '2026-01-13', '2026-01-14', '2026-01-15'];

const item = (id: number, classIds: number[] = []): WeekFillItem => ({
  id,
  titleAr: `نشاط ${id}`,
  classIds,
});

describe('autoFill', () => {
  it('places items in class break slots only', () => {
    const breaks = new Map<number, SchoolSlot[]>([
      [10, [{ day: 2, period: 3 }]],
      [20, [{ day: 0, period: 5 }]],
    ]);
    const r = autoFill({ week: 3, dates: DATES, holidays: [], items: [item(1, [10, 20])], breaks, taken: [] });
    expect(r.placed).toEqual([
      { day: 2, period: 3, programItemId: 1, classId: 10 },
      { day: 0, period: 5, programItemId: 1, classId: 20 },
    ]);
    expect(r.unplaced).toEqual([]);
  });

  it('places items without classes in the first free slot, Sunday period 1 first', () => {
    const r = autoFill({ week: 3, dates: DATES, holidays: [], items: [item(1), item(2)], breaks: new Map(), taken: [] });
    expect(r.placed).toEqual([
      { day: 0, period: 1, programItemId: 1, classId: null },
      { day: 0, period: 2, programItemId: 2, classId: null },
    ]);
  });

  it('skips a holiday Tuesday', () => {
    const breaks = new Map<number, SchoolSlot[]>([
      [10, [{ day: 2, period: 3 }, { day: 3, period: 3 }]],
    ]);
    const r = autoFill({
      week: 3,
      dates: DATES,
      holidays: [{ startsOn: '2026-01-13', endsOn: '2026-01-13' }],
      items: [item(1, [10])],
      breaks,
      taken: [],
    });
    expect(r.placed).toEqual([{ day: 3, period: 3, programItemId: 1, classId: 10 }]);
  });

  it('never uses a taken slot', () => {
    const r = autoFill({
      week: 3,
      dates: DATES,
      holidays: [],
      items: [item(1)],
      breaks: new Map(),
      taken: [{ day: 0, period: 1 }],
    });
    expect(r.placed).toEqual([{ day: 0, period: 2, programItemId: 1, classId: null }]);
  });

  it('returns unplaced when no slot fits', () => {
    const breaks = new Map<number, SchoolSlot[]>([[10, [{ day: 1, period: 4 }]]]);
    const r = autoFill({
      week: 3,
      dates: DATES,
      holidays: [],
      items: [item(1, [10]), item(2, [10]), item(3, [99])],
      breaks,
      taken: [],
    });
    expect(r.placed).toEqual([{ day: 1, period: 4, programItemId: 1, classId: 10 }]);
    expect(r.unplaced).toEqual([2, 3]);
  });

  it('skips adviser blockedSlots', () => {
    const r = autoFill({
      week: 3,
      dates: DATES,
      holidays: [],
      items: [item(1)],
      breaks: new Map(),
      taken: [],
      blockedSlots: [{ day: 0, period: 1 }, { day: 0, period: 2 }],
    });
    expect(r.placed).toEqual([{ day: 0, period: 3, programItemId: 1, classId: null }]);
  });
});
