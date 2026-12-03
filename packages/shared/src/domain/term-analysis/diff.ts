import type { TermSnapshotDiff } from '../../schemas/term-analysis';
import type { TermAnalysisResult } from './types';

function delta(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null) return null;
  return Number((current - previous).toFixed(2));
}

const findingKey = (f: TermAnalysisResult['findings'][number]) =>
  `${f.ruleId}:${f.target.kind}:${f.target.id}`;

/** Computes the diff between the latest saved term-analysis copy and the immediately preceding one. */
export function buildTermSnapshotDiff(
  latest: TermAnalysisResult,
  previous: TermAnalysisResult,
  previousSavedAt: string,
): TermSnapshotDiff {
  const latestKeys = new Set(latest.findings.map(findingKey));
  const previousKeys = new Set(previous.findings.map(findingKey));

  let addedFindings = 0;
  for (const k of latestKeys) if (!previousKeys.has(k)) addedFindings++;

  let removedFindings = 0;
  for (const k of previousKeys) if (!latestKeys.has(k)) removedFindings++;

  return {
    previousSavedAt,
    averageDelta: delta(latest.establishment.average, previous.establishment.average),
    passRateDelta: delta(latest.establishment.passRate, previous.establishment.passRate),
    headcountDelta: latest.establishment.headcount - previous.establishment.headcount,
    findingsDelta: latest.findings.length - previous.findings.length,
    addedFindings,
    removedFindings,
  };
}
