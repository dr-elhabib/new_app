import { describe, expect, it } from 'vitest';
import { GRADE_BANDS, bandOf } from './analysis-cards';

describe('bandOf', () => {
  it('uses inclusive upper bounds and exclusive lower bounds', () => {
    expect(bandOf(20)).toBe('18_20');
    expect(bandOf(18.01)).toBe('18_20');
    expect(bandOf(18)).toBe('16_18');
    expect(bandOf(10.01)).toBe('10_12');
    expect(bandOf(10)).toBe('lt_10');
    expect(bandOf(0)).toBe('lt_10');
  });
});

describe('GRADE_BANDS', () => {
  it('has 6 bands in descending order', () => {
    expect(GRADE_BANDS).toHaveLength(6);
    expect(GRADE_BANDS.map((b) => b.key)).toEqual([
      '18_20',
      '16_18',
      '14_16',
      '12_14',
      '10_12',
      'lt_10',
    ]);
    for (let i = 1; i < GRADE_BANDS.length; i++) {
      expect(GRADE_BANDS[i].max).toBeLessThanOrEqual(GRADE_BANDS[i - 1].min);
    }
  });
});
