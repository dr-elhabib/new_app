import { describe, expect, it } from 'vitest';
import type { ProgramItemView, SchoolTermView, SchoolYearDto } from '@oriachad/shared';
import {
  addDays,
  buildTimelineWeeks,
  computeBarPercent,
  computeProgramKpis,
  filterAndSortProgramItems,
  getBarTone,
  groupItemsByTerm,
  groupTimelineMonths,
  groupTimelineTerms,
  itemProgressPct,
} from './year-program-helpers';

const mockYear: SchoolYearDto = {
  id: 1,
  label: '2026/2027',
  order: 1,
  startsOn: '2026-09-06',
  endsOn: '2026-10-03',
};

const mockTerms: SchoolTermView[] = [
  {
    id: 1,
    schoolYearId: 1,
    term: 'T1',
    startsOn: '2026-09-06',
    endsOn: '2026-12-17',
    examStartsOn: null,
    examEndsOn: null,
  },
  {
    id: 2,
    schoolYearId: 1,
    term: 'T2',
    startsOn: '2027-01-03',
    endsOn: '2027-03-18',
    examStartsOn: null,
    examEndsOn: null,
  },
];

function makeItem(overrides: Partial<ProgramItemView> = {}): ProgramItemView {
  return {
    id: 1,
    technicalCardId: 10,
    categoryCode: 'TCG',
    titleAr: 'نشاط',
    classIds: [],
    plannedStart: '2026-09-06',
    plannedEnd: '2026-09-12',
    status: 'PLANNED',
    statusReason: null,
    startedAt: null,
    doneAt: null,
    overdue: false,
    progress: { done: 1, total: 2 },
    ...overrides,
  };
}

describe('year-program-helpers', () => {
  it('shifts ISO dates cleanly with addDays', () => {
    expect(addDays('2026-09-06', 7)).toBe('2026-09-13');
    expect(addDays('2026-09-06', -7)).toBe('2026-08-30');
  });

  it('builds weeks, months, and term headers', () => {
    const weeks = buildTimelineWeeks(mockYear, [
      { startsOn: '2026-09-13', endsOn: '2026-09-19' },
    ]);
    expect(weeks).toHaveLength(4);
    expect(weeks[0]?.holiday).toBe(false);
    expect(weeks[1]?.holiday).toBe(true);

    const months = groupTimelineMonths(weeks);
    expect(months).toHaveLength(1);
    expect(months[0]?.span).toBe(4);

    const terms = groupTimelineTerms(months, mockTerms);
    expect(terms).toHaveLength(1);
    expect(terms[0]?.label).toBe('الفصل الأول');
  });

  it('computes KPIs, progress percentages, and bar tones', () => {
    const items = [
      makeItem({ id: 1, status: 'DONE', progress: { done: 2, total: 2 } }),
      makeItem({ id: 2, status: 'IN_PROGRESS', overdue: true }),
      makeItem({ id: 3, status: 'PLANNED', overdue: false, progress: { done: 0, total: 4 } }),
    ];
    expect(computeProgramKpis(items)).toEqual({
      total: 3,
      overdue: 1,
      inProgress: 1,
      done: 1,
    });
    expect(itemProgressPct(items[0]!)).toBe(100);
    expect(itemProgressPct(items[1]!)).toBe(50);
    expect(getBarTone(items[0]!)).toBe('done');
    expect(getBarTone(items[1]!)).toBe('overdue');
    expect(getBarTone(items[2]!)).toBe('planned');
  });

  it('filters by category and KPI filter and sorts by plannedStart', () => {
    const a = makeItem({ id: 1, categoryCode: 'TCG', plannedStart: '2026-09-20', overdue: true });
    const b = makeItem({ id: 2, categoryCode: 'TCE', plannedStart: '2026-09-06', status: 'DONE' });
    const c = makeItem({ id: 3, categoryCode: 'TCG', plannedStart: '2026-09-06' });

    expect(
      filterAndSortProgramItems([a, b, c], {
        categoryCode: 'TCG',
        kpiFilter: 'all',
        groupByTerm: false,
        terms: mockTerms,
      }).map((i) => i.id),
    ).toEqual([3, 1]);

    expect(
      filterAndSortProgramItems([a, b, c], {
        categoryCode: '',
        kpiFilter: 'overdue',
        groupByTerm: false,
        terms: mockTerms,
      }).map((i) => i.id),
    ).toEqual([1]);
  });

  it('computes bar percentages with active drag move and resize', () => {
    const item = makeItem({ id: 5, plannedStart: '2026-09-06', plannedEnd: '2026-09-12' });
    expect(computeBarPercent(item, mockYear, 4, null)).toEqual({
      inlineStartPct: 0,
      widthPct: 25,
    });
    expect(
      computeBarPercent(item, mockYear, 4, { id: 5, mode: 'move', startX: 0, deltaWeeks: 2 }),
    ).toEqual({
      inlineStartPct: 50,
      widthPct: 25,
    });
    expect(
      computeBarPercent(item, mockYear, 4, { id: 5, mode: 'resize', startX: 0, deltaWeeks: 1 }),
    ).toEqual({
      inlineStartPct: 0,
      widthPct: 50,
    });
  });

  it('groups items by school term in T1 -> T2 -> T3 order', () => {
    const t1 = makeItem({ id: 1, plannedStart: '2026-09-10' });
    const t2 = makeItem({ id: 2, plannedStart: '2027-01-15' });
    const t3 = makeItem({ id: 3, plannedStart: '2027-04-20' });
    const groups = groupItemsByTerm([t3, t1, t2], mockTerms);
    expect(groups.map((g) => [g.term, g.items.length])).toEqual([
      ['T1', 1],
      ['T2', 1],
      ['T3', 1],
    ]);
  });
});
