import { describe, expect, it } from 'vitest';
import {
  axisForCategory,
  majorityLevel,
  toActivityView,
  toLevelCounts,
  toRepeaters,
  toSectorStats,
  type CareSessionRow,
  type LevelFact,
  type ProgramActivityRow,
  type SectorCountRow,
} from './official-report.mapper';

const L1: LevelFact = { levelCode: '1AS', levelNameAr: 'أولى ثانوي', levelOrder: 10 };
const L2: LevelFact = { levelCode: '2AS', levelNameAr: 'ثانية ثانوي', levelOrder: 11 };
const NONE: LevelFact = { levelCode: null, levelNameAr: null, levelOrder: null };

describe('axisForCategory', () => {
  it.each([
    ['TCI', 'information'],
    ['TC0', 'guidance'],
    ['TCR', 'guidance'],
    ['TCG', null],
    ['TCD', 'other'],
    ['TCE', 'other'],
    ['TCP', 'other'],
    ['TCT', 'other'],
    ['XYZ', 'other'],
    [null, 'other'],
  ])('maps %s to %s', (code, axis) => {
    expect(axisForCategory(code)).toBe(axis);
  });
});

describe('majorityLevel', () => {
  it('returns the most frequent level', () => {
    expect(majorityLevel([L1, L1, L2])).toEqual(L1);
  });
  it('breaks ties by lowest level order', () => {
    expect(majorityLevel([L2, L1])).toEqual(L1);
  });
  it('returns null for empty input', () => {
    expect(majorityLevel([])).toBeNull();
  });
  it('ignores uncoded entries when a coded level exists', () => {
    expect(majorityLevel([NONE, NONE, L2])).toEqual(L2);
  });
  it('returns null when only uncoded entries exist', () => {
    expect(majorityLevel([NONE])).toBeNull();
  });
});

describe('toLevelCounts', () => {
  const individual = (id: number, topicAr: string | null): CareSessionRow => ({
    id,
    kind: 'INDIVIDUAL',
    withParent: false,
    topicAr,
    levels: [L2],
  });
  it('groups sessions by level, ordered, unknown last', () => {
    const sessions: CareSessionRow[] = [
      individual(1, 'قلق الامتحان'),
      individual(2, null),
      { id: 3, kind: 'GROUP', withParent: false, topicAr: null, levels: [L1, L1, L2] },
      { id: 4, kind: 'GROUP', withParent: false, topicAr: null, levels: [] },
    ];
    expect(toLevelCounts(sessions)).toEqual([
      { levelCode: '1AS', levelNameAr: 'أولى ثانوي', count: 1, topicsAr: [] },
      { levelCode: '2AS', levelNameAr: 'ثانية ثانوي', count: 2, topicsAr: ['قلق الامتحان'] },
      { levelCode: null, levelNameAr: 'غير محدد', count: 1, topicsAr: [] },
    ]);
  });
  it('dedupes topics', () => {
    const result = toLevelCounts([individual(1, 'أ'), individual(2, 'أ')]);
    expect(result[0]?.topicsAr).toEqual(['أ']);
  });
});

describe('toSectorStats / toRepeaters', () => {
  const row = (
    level: LevelFact,
    stream: string | null,
    sex: 'M' | 'F',
    repeating: boolean,
    count: number,
  ): SectorCountRow => ({
    ...level,
    streamCode: stream,
    streamNameAr: stream,
    sex,
    repeating,
    count,
  });
  const rows = [
    row(L2, 'SE', 'F', true, 1),
    row(L2, 'SE', 'F', false, 1),
    row(L2, 'SE', 'M', false, 1),
    row(L1, null, 'M', false, 1),
  ];

  it('aggregates groups per level in order', () => {
    const { levels } = toSectorStats(rows);
    expect(levels.map((l) => l.levelCode)).toEqual(['1AS', '2AS']);
    expect(levels[1]?.groups[0]).toEqual({
      streamCode: 'SE',
      streamNameAr: 'SE',
      girls: 2,
      boys: 1,
      total: 3,
      repeatGirls: 1,
      repeatBoys: 0,
      repeatTotal: 1,
    });
    expect(levels[0]?.groups[0]).toMatchObject({ streamCode: null, streamNameAr: null });
  });

  it('counts repeaters', () => {
    expect(toRepeaters(rows)).toEqual({ total: 1, girls: 1 });
  });
});

describe('toActivityView', () => {
  const base: ProgramActivityRow = {
    programItemId: 1,
    titleAr: 'نشاط',
    plannedStart: '2026-10-01',
    plannedEnd: '2026-10-05',
    status: 'PLANNED',
    categoryCode: 'TCI',
    classCount: 2,
    doneSteps: 0,
    totalSteps: 0,
    doneByPeriodEnd: false,
    levelNamesAr: [],
    feedback: null,
  };
  it('treats DONE by period end with no steps as 100%', () => {
    expect(toActivityView({ ...base, status: 'DONE', doneByPeriodEnd: true }).progressPct).toBe(100);
  });
  it('treats DONE by period end as 100% even when steps are incomplete', () => {
    const done = { ...base, status: 'DONE' as const, doneByPeriodEnd: true, doneSteps: 1, totalSteps: 3 };
    expect(toActivityView(done).progressPct).toBe(100);
  });
  it('uses the step ratio for a task marked DONE only after the period end', () => {
    const later = { ...base, status: 'DONE' as const, doneByPeriodEnd: false, doneSteps: 1, totalSteps: 3 };
    expect(toActivityView(later).progressPct).toBe(33);
    expect(toActivityView({ ...later, doneSteps: 0, totalSteps: 0 }).progressPct).toBe(0);
  });
  it('treats PLANNED with no steps as 0%', () => {
    expect(toActivityView(base).progressPct).toBe(0);
  });
  it('computes step ratio, rounded', () => {
    const half = { ...base, status: 'IN_PROGRESS' as const, doneSteps: 1, totalSteps: 2 };
    expect(toActivityView(half).progressPct).toBe(50);
    expect(toActivityView({ ...half, totalSteps: 3 }).progressPct).toBe(33);
  });
  it('joins audience names', () => {
    const view = toActivityView({ ...base, levelNamesAr: ['أولى ثانوي', 'ثانية ثانوي'] });
    expect(view.audienceAr).toBe('أولى ثانوي، ثانية ثانوي');
    expect(view.classCount).toBe(2);
  });
});
