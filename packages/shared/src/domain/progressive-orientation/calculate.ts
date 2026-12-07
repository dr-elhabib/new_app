import { groupFindingsByDiagnosis } from '../findings';
import { buildProgressiveRows } from './rows';
import { evaluateProgressiveRules } from './rules';
import type {
  ProgressiveOrientationInput,
  ProgressiveOrientationResult,
  ProgressiveOverview,
  ProgressiveStudentRow,
} from './types';

function computeOverview(
  students: ProgressiveStudentRow[],
  departuresCount: number,
): ProgressiveOverview {
  let compared = 0;
  let arrivals = 0;
  let proposalChanged = 0;
  let toOtherStream = 0;
  let toNoProposal = 0;
  let toRepeatOrLeave = 0;
  let wishChangeCount = 0;

  for (const s of students) {
    wishChangeCount += s.metrics.wishChanges;
    if (s.arrival || s.previous === null) {
      if (s.arrival) arrivals += 1;
      continue;
    }
    compared += 1;
    if (s.metrics.proposalChanged === 1) {
      proposalChanged += 1;
      if (
        s.current.status === 'EXPECTED_REPEAT' ||
        s.current.status === 'EXPECTED_LEAVE'
      ) {
        toRepeatOrLeave += 1;
      } else if (s.current.proposedOptionId === null) {
        toNoProposal += 1;
      } else if (s.current.proposedOptionId !== s.previous.proposedOptionId) {
        toOtherStream += 1;
      }
    }
  }

  return {
    compared,
    arrivals,
    departures: departuresCount,
    proposalChanged,
    toOtherStream,
    toNoProposal,
    toRepeatOrLeave,
    wishChangeCount,
  };
}

function computeMovement(
  students: ProgressiveStudentRow[],
): Array<{ fromNameAr: string | null; toNameAr: string | null; count: number }> {
  const counts = new Map<
    string,
    { fromNameAr: string | null; toNameAr: string | null; count: number }
  >();
  for (const s of students) {
    if (!s.previous) continue;
    const fromNameAr = s.previous.proposedOptionNameAr;
    const toNameAr = s.current.proposedOptionNameAr;
    const key = `${fromNameAr ?? '__NULL__'}->${toNameAr ?? '__NULL__'}`;
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, { fromNameAr, toNameAr, count: 1 });
    }
  }
  return [...counts.values()].sort(
    (a, b) =>
      (a.fromNameAr ?? '').localeCompare(b.fromNameAr ?? '', 'ar') ||
      (a.toNameAr ?? '').localeCompare(b.toNameAr ?? '', 'ar'),
  );
}

export function calculateProgressiveOrientation(
  input: ProgressiveOrientationInput,
): ProgressiveOrientationResult {
  const { students, departures, warnings } = buildProgressiveRows(input);
  const { findings, proposedGroups } = evaluateProgressiveRules({
    rows: students,
    subjectNamesAr: input.subjectNamesAr,
    rules: input.rules,
  });

  const hasPreviousComparison = input.station === 'T1T2' && input.previous !== null;

  return {
    station: input.station,
    students,
    departures,
    overview: input.station === 'T1' ? null : computeOverview(students, departures.length),
    movement: hasPreviousComparison ? computeMovement(students) : [],
    findings,
    byDiagnosis: groupFindingsByDiagnosis(findings),
    proposedGroups,
    warnings,
  };
}
