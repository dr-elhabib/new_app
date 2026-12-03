import type { TermYearOverYearLevel, TermYearOverYearView } from '../../schemas/term-analysis';
import type { TermAnalysisResult } from './types';

function delta(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null) return null;
  return Number((current - previous).toFixed(2));
}

/**
 * Compares the current term analysis result against the same term's saved copy
 * from the previous school year (establishment + per-level average & pass rate).
 */
export function buildTermYearOverYear(
  current: TermAnalysisResult,
  previous: TermAnalysisResult,
  previousYearLabel: string,
  savedAt: string,
): TermYearOverYearView {
  const prevByLevel = new Map(previous.levels.map((l) => [l.levelCode, l]));
  const levels: TermYearOverYearLevel[] = current.levels.map((lvl) => {
    const prev = prevByLevel.get(lvl.levelCode);
    const prevAvg = prev?.average ?? null;
    const prevPass = prev?.passRate ?? null;
    return {
      levelCode: lvl.levelCode,
      currentAverage: lvl.average,
      previousAverage: prevAvg,
      averageDelta: delta(lvl.average, prevAvg),
      currentPassRate: lvl.passRate,
      previousPassRate: prevPass,
      passRateDelta: delta(lvl.passRate, prevPass),
    };
  });

  return {
    previousYearLabel,
    savedAt,
    establishment: {
      currentAverage: current.establishment.average,
      previousAverage: previous.establishment.average,
      averageDelta: delta(current.establishment.average, previous.establishment.average),
      currentPassRate: current.establishment.passRate,
      previousPassRate: previous.establishment.passRate,
      passRateDelta: delta(current.establishment.passRate, previous.establishment.passRate),
    },
    levels,
  };
}
