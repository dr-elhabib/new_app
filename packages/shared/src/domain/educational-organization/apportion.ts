/**
 * Largest-remainder (Hamilton) apportionment.
 * Guarantees the result sums to `total`. Ties go to the lower index.
 * When every weight is 0, `total > 0` goes entirely to index 0 (if weights is non-empty).
 */
export function apportion(total: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const cleanTotal = Math.max(0, Math.round(total));
  const result = new Array<number>(weights.length).fill(0);
  if (cleanTotal === 0) return result;

  const safeWeights = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  const weightSum = safeWeights.reduce((acc, w) => acc + w, 0);
  if (weightSum === 0) {
    result[0] = cleanTotal;
    return result;
  }

  const exact = safeWeights.map((w) => (cleanTotal * w) / weightSum);
  const floors = exact.map((e) => Math.floor(e));
  const remainder = cleanTotal - floors.reduce((acc, f) => acc + f, 0);

  const remainders = exact.map((e, i) => ({ index: i, frac: e - floors[i]! }));
  remainders.sort((a, b) => {
    if (Math.abs(b.frac - a.frac) > 1e-12) return b.frac - a.frac;
    return a.index - b.index;
  });

  for (let i = 0; i < floors.length; i++) {
    result[i] = floors[i]!;
  }
  for (let i = 0; i < remainder; i++) {
    const idx = remainders[i]!.index;
    result[idx] = result[idx]! + 1;
  }

  return result;
}
