import { describe, expect, it } from 'vitest';
import { GRADE_BANDS } from '../../schemas/analysis-cards';
import { buildTermAnalysisReport } from './report';
import type { BandCounts, GroupStats, TermAnalysisResult } from './types';

function emptyBands(): BandCounts {
  return Object.fromEntries(GRADE_BANDS.map((b) => [b.key, { count: 0, pct: 0 }])) as BandCounts;
}

const sampleStats: GroupStats = {
  headcount: 25,
  withAverage: 25,
  average: 12.1,
  highest: 17.5,
  lowest: 7.2,
  passCount: 18,
  passRate: 72,
  below10Count: 7,
  repeaters: 1,
  bands: emptyBands(),
  previousAverage: null,
  progress: null,
};

describe('buildTermAnalysisReport', () => {
  it('builds the official report view with Arabic term label and sections', () => {
    const result: TermAnalysisResult = {
      term: 'T2',
      establishment: { ...sampleStats, byGender: { M: sampleStats, F: sampleStats } },
      levels: [{ levelCode: '4AM', ...sampleStats }],
      streams: [],
      classes: [{ classId: 1, code: '4AM1', levelCode: '4AM', streamCode: null, rankInLevel: 1, ...sampleStats }],
      subjects: [],
      students: [],
      progress: { declined: [], improved: [] },
      mismatches: [],
      excluded: { noAverage: [], incompleteAverage: [] },
      findings: [],
      byDiagnosis: [],
      proposedGroups: [],
    };

    const report = buildTermAnalysisReport({
      term: 'T2',
      computedAt: '2026-03-01T10:00:00.000Z',
      savedAt: '2026-03-01T10:00:00.000Z',
      result,
      yearOverYear: null,
    });

    expect(report.term).toBe('T2');
    expect(report.termLabelAr).toBe('الفصل الثاني');
    expect(report.levels).toHaveLength(1);
    expect(report.classes).toHaveLength(1);
    expect(report.yearOverYear).toBeNull();
  });
});
