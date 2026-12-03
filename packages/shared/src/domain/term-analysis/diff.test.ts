import { describe, expect, it } from 'vitest';
import { GRADE_BANDS } from '../../schemas/analysis-cards';
import { buildTermSnapshotDiff } from './diff';
import type { BandCounts, GroupStats, TermAnalysisResult } from './types';

function emptyBands(): BandCounts {
  return Object.fromEntries(GRADE_BANDS.map((b) => [b.key, { count: 0, pct: 0 }])) as BandCounts;
}

function makeStats(headcount: number, average: number, passRate: number): GroupStats {
  return {
    headcount,
    withAverage: headcount,
    average,
    highest: 18,
    lowest: 6,
    passCount: 20,
    passRate,
    below10Count: 10,
    repeaters: 1,
    bands: emptyBands(),
    previousAverage: null,
    progress: null,
  };
}

function makeFinding(ruleId: number, studentId: number): TermAnalysisResult['findings'][number] {
  return {
    ruleId,
    target: { kind: 'STUDENT', id: studentId, labelAr: `S${studentId}` },
    diagnosis: {
      id: 1,
      version: 1,
      titleAr: 'تشخيص',
      categoryAr: 'دراسي',
      supports: [],
      supportStudents: [],
      supportCounselors: [],
      requiredProcedures: [],
      directionSheds: [],
    },
    values: [],
    whyAr: 'سبب',
  };
}

function makeResult(headcount: number, average: number, passRate: number, findings: TermAnalysisResult['findings']): TermAnalysisResult {
  const est = makeStats(headcount, average, passRate);
  return {
    term: 'T1',
    establishment: { ...est, byGender: { M: est, F: est } },
    levels: [],
    streams: [],
    classes: [],
    subjects: [],
    students: [],
    progress: null,
    mismatches: [],
    excluded: { noAverage: [], incompleteAverage: [] },
    findings,
    byDiagnosis: [],
    proposedGroups: [],
  };
}

describe('buildTermSnapshotDiff', () => {
  it('computes KPI deltas and added/removed findings between two saves', () => {
    const prev = makeResult(30, 11.5, 65, [makeFinding(1, 10), makeFinding(1, 11)]);
    const latest = makeResult(32, 12.0, 70, [makeFinding(1, 11), makeFinding(1, 12), makeFinding(2, 13)]);

    const diff = buildTermSnapshotDiff(latest, prev, '2026-12-01T10:00:00.000Z');
    expect(diff).toEqual({
      previousSavedAt: '2026-12-01T10:00:00.000Z',
      averageDelta: 0.5,
      passRateDelta: 5,
      headcountDelta: 2,
      findingsDelta: 1,
      addedFindings: 2,
      removedFindings: 1,
    });
  });
});
