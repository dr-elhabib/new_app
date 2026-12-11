import type { ImpactInput, StudentImpactResult } from './types';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeStudentImpact(input: ImpactInput): StudentImpactResult {
  const averageDelta =
    input.referenceAverage !== null && input.targetAverage !== null
      ? round2(input.targetAverage - input.referenceAverage)
      : null;

  const improved = averageDelta !== null ? averageDelta > 0 : null;

  const subjects = input.subjects.map((s) => ({
    ...s,
    markDelta:
      s.referenceMark !== null && s.targetMark !== null
        ? round2(s.targetMark - s.referenceMark)
        : null,
  }));

  return {
    referenceAverage: input.referenceAverage,
    targetAverage: input.targetAverage,
    averageDelta,
    improved,
    subjects,
  };
}
