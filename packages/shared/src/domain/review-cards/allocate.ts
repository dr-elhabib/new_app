import type {
  AllocatedSubject,
  AllocationInput,
  AllocationResult,
  AllocationSettingsInput,
} from './types';

export function getUnitMinutesForCoefficient(
  coefficient: number,
  settings: AllocationSettingsInput,
): number {
  if (coefficient >= settings.primaryCoeffThreshold) {
    return settings.primaryMinMinutes;
  }
  if (coefficient >= settings.secondary1CoeffThreshold) {
    return settings.secondary1MinMinutes;
  }
  return settings.secondary2MinMinutes;
}

/**
 * Allocates `totalWeeklyMinutes` across eligible subjects using:
 * 1) weakness = max(0.05, (20 - mark) / 20)
 * 2) weight = weakness * coefficient
 * 3) Hamilton (largest remainder) distribution in `unitMinutes` steps,
 *    preserving the exact `totalWeeklyMinutes` sum.
 */
export function allocateSubjectMinutes(input: AllocationInput): AllocationResult {
  if (!Number.isFinite(input.totalWeeklyMinutes) || input.totalWeeklyMinutes <= 0) {
    return { ok: false, reason: 'INVALID_TOTAL_MINUTES' };
  }

  const excluded = new Set(input.settings.excludedSubjectCodes);
  const eligible = input.subjects.filter(
    (s) => !excluded.has(s.subjectCode) && !s.isAbsent && s.mark !== null && Number.isFinite(s.mark),
  );

  if (eligible.length === 0) {
    return { ok: false, reason: 'NO_ELIGIBLE_SUBJECTS' };
  }

  const weighted = eligible.map((s) => {
    const mark = Math.min(20, Math.max(0, s.mark as number));
    const weaknessScore = Math.max(0.05, (20 - mark) / 20);
    const weight = weaknessScore * s.coefficient;
    const unitMinutes = getUnitMinutesForCoefficient(s.coefficient, input.settings);
    return {
      subjectCode: s.subjectCode,
      coefficient: s.coefficient,
      referenceMark: mark,
      weaknessScore,
      weight,
      unitMinutes,
    };
  });

  const totalWeight = weighted.reduce((sum, s) => sum + s.weight, 0);
  if (totalWeight <= 0) {
    return { ok: false, reason: 'NO_ELIGIBLE_SUBJECTS' };
  }

  const totalMinutes = Math.floor(input.totalWeeklyMinutes);
  let remaining = totalMinutes;

  const rows: Array<AllocatedSubject & { remainderRatio: number }> = weighted.map((s) => {
    const percentage = s.weight / totalWeight;
    const rawMinutes = percentage * totalMinutes;
    const baseUnits = Math.floor(rawMinutes / s.unitMinutes);
    const allocatedMinutes = Math.min(baseUnits * s.unitMinutes, remaining);
    remaining -= allocatedMinutes;
    const remainder = rawMinutes - allocatedMinutes;
    return {
      ...s,
      percentage,
      allocatedMinutes,
      insufficientTime: false,
      remainderRatio: remainder / s.unitMinutes,
    };
  });

  // Hamilton largest-remainder pass in unitMinutes increments
  const byRemainder = [...rows].sort((a, b) => {
    if (b.remainderRatio !== a.remainderRatio) return b.remainderRatio - a.remainderRatio;
    return b.weight - a.weight;
  });

  for (const row of byRemainder) {
    if (remaining <= 0) break;
    if (remaining >= row.unitMinutes) {
      row.allocatedMinutes += row.unitMinutes;
      remaining -= row.unitMinutes;
    }
  }

  // If sub-unit minutes remain, attach them to the highest-priority subject so 0 minutes are lost
  if (remaining > 0) {
    const byPriority = [...rows].sort((a, b) => b.weight - a.weight);
    const target = byPriority.find((r) => r.allocatedMinutes > 0) ?? byPriority[0];
    if (target) {
      target.allocatedMinutes += remaining;
      remaining = 0;
    }
  }

  const subjects: AllocatedSubject[] = rows
    .map(({ remainderRatio: _r, ...rest }) => ({
      ...rest,
      insufficientTime: rest.allocatedMinutes < rest.unitMinutes,
    }))
    .sort((a, b) => b.weight - a.weight);

  return { ok: true, subjects };
}
