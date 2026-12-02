import { describe, expect, it } from 'vitest';
import { bandCounts, competitionRanks, mean, termBandOf } from './stats';

describe('termBandOf ([min, max[, D4)', () => {
  it('puts 10 in 10–12, keeps 9.99 below 10, and 20 in the top band', () => {
    expect(termBandOf(10)).toBe('10_12');
    expect(termBandOf(9.99)).toBe('lt_10');
    expect(termBandOf(12)).toBe('12_14');
    expect(termBandOf(20)).toBe('18_20');
    expect(termBandOf(0)).toBe('lt_10');
  });
});

describe('bandCounts', () => {
  it('counts and gives percentages over the values', () => {
    const b = bandCounts([9, 10, 12, 20]);
    for (const key of ['lt_10', '10_12', '12_14', '18_20'] as const) {
      expect(b[key]).toEqual({ count: 1, pct: 25 });
    }
    expect(b['14_16']).toEqual({ count: 0, pct: 0 });
  });

  it('no values gives zeros, never NaN', () => {
    expect(Object.values(bandCounts([]))).toEqual(Array(6).fill({ count: 0, pct: 0 }));
  });
});

describe('competitionRanks', () => {
  it('ranks descending; ties share a rank and the next one skips; null is not ranked', () => {
    const r = competitionRanks([
      { key: 'a', value: 12 },
      { key: 'b', value: 14 },
      { key: 'c', value: 12 },
      { key: 'd', value: 10 },
      { key: 'e', value: null },
    ]);
    expect(Object.fromEntries(r)).toEqual({ b: 1, a: 2, c: 2, d: 4 });
    expect(r.has('e')).toBe(false);
  });
});

describe('mean', () => {
  it('is null for no values', () => {
    expect(mean([])).toBeNull();
    expect(mean([10, 13])).toBe(11.5);
  });
});
