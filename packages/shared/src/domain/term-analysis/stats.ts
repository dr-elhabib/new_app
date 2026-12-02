import { type BandKey, GRADE_BANDS } from '../../schemas/analysis-cards';
import type { BandCounts } from './types';

/**
 * Small statistics for the term analysis. Bands use the card keys (`GRADE_BANDS`)
 * with `[min, max[` intervals (D4): 10 is in 10–12, the same "pass = ≥ 10" as
 * everywhere else, and 20 is in the top band.
 */

export function termBandOf(value: number): BandKey {
  for (const band of GRADE_BANDS) {
    if (value >= band.min) return band.key;
  }
  return 'lt_10';
}

export function bandCounts(values: number[]): BandCounts {
  const out = Object.fromEntries(GRADE_BANDS.map((b) => [b.key, { count: 0, pct: 0 }])) as BandCounts;
  for (const v of values) out[termBandOf(v)].count += 1;
  if (values.length > 0) {
    for (const key of Object.keys(out) as BandKey[]) out[key].pct = (out[key].count / values.length) * 100;
  }
  return out;
}

/** Competition ranks (1, 2, 2, 4), highest value first; items without a value get no rank. */
export function competitionRanks<K>(items: Array<{ key: K; value: number | null }>): Map<K, number> {
  const ranked = items
    .filter((i): i is { key: K; value: number } => i.value !== null && Number.isFinite(i.value))
    .sort((a, b) => b.value - a.value);
  const ranks = new Map<K, number>();
  ranked.forEach((item, index) => {
    const previous = ranked[index - 1];
    ranks.set(item.key, previous && previous.value === item.value ? ranks.get(previous.key)! : index + 1);
  });
  return ranks;
}

export function mean(values: number[]): number | null {
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
}
