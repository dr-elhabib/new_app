import { describe, expect, it } from 'vitest';
import { GRADE_BANDS } from '../../schemas/analysis-cards';
import type { BandCounts, GroupStats, TermAnalysisResult } from './types';
import { buildTermYearOverYear } from './yoy';

function emptyBands(): BandCounts {
  return Object.fromEntries(GRADE_BANDS.map((b) => [b.key, { count: 0, pct: 0 }])) as BandCounts;
}

function stats(average: number | null, passRate: number | null): GroupStats {
  return {
    headcount: 30,
    withAverage: 30,
    average,
    highest: 18,
    lowest: 6,
    passCount: 20,
    passRate,
    below10Count: 10,
    repeaters: 2,
    bands: emptyBands(),
    previousAverage: null,
    progress: null,
  };
}

function makeResult(estAvg: number, estPass: number, levels: Array<{ code: string; avg: number; pass: number }>): TermAnalysisResult {
  return {
    term: 'T1',
    establishment: { ...stats(estAvg, estPass), byGender: { M: stats(estAvg, estPass), F: stats(estAvg, estPass) } },
    levels: levels.map((l) => ({ levelCode: l.code, ...stats(l.avg, l.pass) })),
    streams: [],
    classes: [],
    subjects: [],
    students: [],
    progress: null,
    mismatches: [],
    excluded: { noAverage: [], incompleteAverage: [] },
    findings: [],
    byDiagnosis: [],
    proposedGroups: [],
  };
}

describe('buildTermYearOverYear', () => {
  it('computes establishment and per-level deltas against the previous year', () => {
    const current = makeResult(12.5, 72.4, [
      { code: '1AM', avg: 13.0, pass: 78.0 },
      { code: '4AM', avg: 11.8, pass: 65.0 },
    ]);
    const previous = makeResult(11.9, 68.0, [
      { code: '1AM', avg: 12.2, pass: 74.5 },
    ]);

    const yoy = buildTermYearOverYear(current, previous, '2025/2026', '2026-01-15T10:00:00.000Z');
    expect(yoy.previousYearLabel).toBe('2025/2026');
    expect(yoy.establishment).toEqual({
      currentAverage: 12.5,
      previousAverage: 11.9,
      averageDelta: 0.6,
      currentPassRate: 72.4,
      previousPassRate: 68.0,
      passRateDelta: 4.4,
    });
    expect(yoy.levels).toEqual([
      {
        levelCode: '1AM',
        currentAverage: 13.0,
        previousAverage: 12.2,
        averageDelta: 0.8,
        currentPassRate: 78.0,
        previousPassRate: 74.5,
        passRateDelta: 3.5,
      },
      {
        levelCode: '4AM',
        currentAverage: 11.8,
        previousAverage: null,
        averageDelta: null,
        currentPassRate: 65.0,
        previousPassRate: null,
        passRateDelta: null,
      },
    ]);
  });
});
