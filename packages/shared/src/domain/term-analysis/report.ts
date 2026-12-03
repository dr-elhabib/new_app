import type { TermYearOverYearView } from '../../schemas/term-analysis';
import { formatClassCodeAr, formatLevelAr, formatStreamAr } from '../classes';
import { TERM_KEY_AR, type TermAnalysisResult, type TermKey } from './types';

export interface TermAnalysisReportInput {
  term: TermKey;
  computedAt: string | null;
  savedAt: string | null;
  result: TermAnalysisResult;
  yearOverYear?: TermYearOverYearView | null;
}

export interface TermAnalysisReportView {
  term: TermKey;
  termLabelAr: string;
  computedAt: string | null;
  savedAt: string | null;
  establishment: TermAnalysisResult['establishment'];
  levels: Array<TermAnalysisResult['levels'][number] & { levelLabelAr: string }>;
  streams: Array<TermAnalysisResult['streams'][number] & { streamLabelAr: string; levelLabelAr: string }>;
  classes: Array<TermAnalysisResult['classes'][number] & { codeAr: string }>;
  subjects: Array<TermAnalysisResult['subjects'][number] & { levelLabelAr: string | null }>;
  progress: TermAnalysisResult['progress'];
  byDiagnosis: TermAnalysisResult['byDiagnosis'];
  proposedGroups: TermAnalysisResult['proposedGroups'];
  yearOverYear:
    | (Omit<TermYearOverYearView, 'levels'> & {
        levels: Array<TermYearOverYearView['levels'][number] & { levelLabelAr: string }>;
      })
    | null;
}

/** Shapes a saved term-analysis result into the payload consumed by `term-analysis-report.typ`. */
export function buildTermAnalysisReport(input: TermAnalysisReportInput): TermAnalysisReportView {
  const { result } = input;
  return {
    term: input.term,
    termLabelAr: TERM_KEY_AR[input.term],
    computedAt: input.computedAt,
    savedAt: input.savedAt,
    establishment: result.establishment,
    levels: result.levels.map((l) => ({ ...l, levelLabelAr: formatLevelAr(l.levelCode) })),
    streams: result.streams.map((s) => ({
      ...s,
      streamLabelAr: formatStreamAr(s.streamCode),
      levelLabelAr: formatLevelAr(s.levelCode),
    })),
    classes: result.classes.map((c) => ({ ...c, codeAr: formatClassCodeAr(c.code) })),
    subjects: result.subjects.map((s) => ({
      ...s,
      levelLabelAr: s.levelCode ? formatLevelAr(s.levelCode) : null,
    })),
    progress: result.progress,
    byDiagnosis: result.byDiagnosis,
    proposedGroups: result.proposedGroups,
    yearOverYear: input.yearOverYear
      ? {
          ...input.yearOverYear,
          levels: input.yearOverYear.levels.map((l) => ({ ...l, levelLabelAr: formatLevelAr(l.levelCode) })),
        }
      : null,
  };
}
