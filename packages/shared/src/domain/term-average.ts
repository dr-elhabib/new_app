/**
 * Term general average (المعدل الفصلي), decision D1 of the term analysis:
 * the official average from the Ministry sheet is the source of truth; the
 * average computed from marks and coefficients is the fallback and the cross-check.
 * Pure: no database, no "today". A missing or absent mark is never counted as 0.
 */

/** Where a stored average comes from: the imported Ministry sheet, or typed in the grade grid. */
export type StoredTermAverageSource = 'IMPORTED' | 'MANUAL';
/** Where the average in use comes from. */
export type TermAverageSource = StoredTermAverageSource | 'COMPUTED';

export interface StoredTermAverage {
  value: number;
  source: StoredTermAverageSource;
}

export interface WeightedAverage {
  /** Σ(mark × coefficient) / Σ(coefficient) over the subjects that have a mark; null when none has. */
  value: number | null;
  /** True when every expected subject has a mark. */
  complete: boolean;
  missingSubjects: string[];
}

export interface ResolvedTermAverage {
  /** The average to use: the stored one, else a complete computed one, else null. */
  value: number | null;
  source: TermAverageSource | null;
  computed: WeightedAverage;
  /** |stored − computed| when both exist and the computed one is complete; otherwise null. */
  gap: number | null;
}

/** Above this gap the stored and computed averages disagree (rounding stays below it). */
export const AVERAGE_MISMATCH_TOLERANCE = 0.05;

const isMark = (v: number | null | undefined): v is number =>
  typeof v === 'number' && Number.isFinite(v);

/**
 * Weighted average over the expected subjects. A subject without a coefficient
 * weighs 1 (primary school); a coefficient of 0 or less takes the subject out.
 */
export function weightedTermAverage(
  subjects: ReadonlyArray<{ code: string; coefficient?: number }>,
  marks: Readonly<Record<string, number | null | undefined>>,
): WeightedAverage {
  let points = 0;
  let weights = 0;
  const missingSubjects: string[] = [];
  for (const s of subjects) {
    const coefficient = s.coefficient ?? 1;
    if (coefficient <= 0) continue;
    const mark = marks[s.code];
    if (!isMark(mark)) {
      missingSubjects.push(s.code);
      continue;
    }
    points += mark * coefficient;
    weights += coefficient;
  }
  return {
    value: weights === 0 ? null : points / weights,
    complete: weights > 0 && missingSubjects.length === 0,
    missingSubjects,
  };
}

export function resolveTermAverage(
  stored: StoredTermAverage | null,
  computed: WeightedAverage,
): ResolvedTermAverage {
  if (stored) {
    const gap =
      computed.complete && computed.value !== null ? Math.abs(stored.value - computed.value) : null;
    return { value: stored.value, source: stored.source, computed, gap };
  }
  if (computed.complete) return { value: computed.value, source: 'COMPUTED', computed, gap: null };
  return { value: null, source: null, computed, gap: null };
}

/** True when the stored average and the complete computed one differ by more than the tolerance. */
export function isAverageMismatch(r: ResolvedTermAverage): boolean {
  // The epsilon keeps 12.50 vs 12.45 (a gap of exactly 0.05) from tripping on float error.
  return r.gap !== null && r.gap > AVERAGE_MISMATCH_TOLERANCE + 1e-9;
}
