import { describe, expect, it } from 'vitest';
import {
  isAverageMismatch,
  resolveTermAverage,
  weightedTermAverage,
} from './term-average';

const SUBJECTS = [
  { code: 'MATH', coefficient: 4 },
  { code: 'AR', coefficient: 5 },
  { code: 'SPORT', coefficient: 1 },
];

describe('weightedTermAverage', () => {
  it('weights each mark by its coefficient', () => {
    const r = weightedTermAverage(SUBJECTS, { MATH: 12, AR: 10, SPORT: 18 });
    // (48 + 50 + 18) / 10
    expect(r.value).toBeCloseTo(11.6, 10);
    expect(r.complete).toBe(true);
    expect(r.missingSubjects).toEqual([]);
  });

  it('a missing or absent mark is left out, never counted as 0, and makes the average incomplete', () => {
    const r = weightedTermAverage(SUBJECTS, { MATH: 12, AR: null });
    expect(r.value).toBe(12);
    expect(r.complete).toBe(false);
    expect(r.missingSubjects).toEqual(['AR', 'SPORT']);
  });

  it('no mark at all gives null, not 0 or NaN', () => {
    const r = weightedTermAverage(SUBJECTS, {});
    expect(r.value).toBeNull();
    expect(r.complete).toBe(false);
  });

  it('a subject without a coefficient weighs 1 (primary school)', () => {
    const r = weightedTermAverage([{ code: 'MATH' }, { code: 'AR' }], { MATH: 9, AR: 13 });
    expect(r.value).toBe(11);
  });

  it('a coefficient of 0 takes the subject out', () => {
    const r = weightedTermAverage([{ code: 'MATH', coefficient: 2 }, { code: 'TAM', coefficient: 0 }], {
      MATH: 14,
    });
    expect(r.value).toBe(14);
    expect(r.complete).toBe(true);
  });

  it('no subjects is incomplete with a null value', () => {
    expect(weightedTermAverage([], { MATH: 12 })).toEqual({
      value: null,
      complete: false,
      missingSubjects: [],
    });
  });
});

describe('resolveTermAverage', () => {
  const complete = weightedTermAverage(SUBJECTS, { MATH: 12, AR: 10, SPORT: 18 }); // 11.6
  const partial = weightedTermAverage(SUBJECTS, { MATH: 12 });

  it('the stored official average wins over the computed one', () => {
    const r = resolveTermAverage({ value: 11.62, source: 'IMPORTED' }, complete);
    expect(r.value).toBe(11.62);
    expect(r.source).toBe('IMPORTED');
    expect(r.gap).toBeCloseTo(0.02, 10);
    expect(isAverageMismatch(r)).toBe(false);
  });

  it('flags a stored average that disagrees with the complete computed one', () => {
    const r = resolveTermAverage({ value: 12.5, source: 'IMPORTED' }, complete);
    expect(isAverageMismatch(r)).toBe(true);
  });

  it('a gap of exactly the tolerance is not a mismatch', () => {
    const r = resolveTermAverage({ value: 11.65, source: 'MANUAL' }, complete);
    expect(isAverageMismatch(r)).toBe(false);
  });

  it('no cross-check against an incomplete computed average', () => {
    const r = resolveTermAverage({ value: 9, source: 'IMPORTED' }, partial);
    expect(r.value).toBe(9);
    expect(r.gap).toBeNull();
    expect(isAverageMismatch(r)).toBe(false);
  });

  it('falls back to a complete computed average', () => {
    const r = resolveTermAverage(null, complete);
    expect(r.value).toBeCloseTo(11.6, 10);
    expect(r.source).toBe('COMPUTED');
  });

  it('an incomplete computed average is not used', () => {
    const r = resolveTermAverage(null, partial);
    expect(r.value).toBeNull();
    expect(r.source).toBeNull();
    expect(r.computed.value).toBe(12);
  });
});
