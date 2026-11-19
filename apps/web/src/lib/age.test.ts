import { describe, expect, it } from 'vitest';
import { computeAgeYears } from './age';

describe('computeAgeYears', () => {
  it('computes whole completed years', () => {
    const y = new Date().getFullYear() - 16;
    // Born on Jan 1 of (now - 16): at least 15 completed years regardless of month.
    expect(computeAgeYears(`${y}-01-01`)).toBeGreaterThanOrEqual(15);
    expect(computeAgeYears(`${y}-01-01`)).toBeLessThanOrEqual(16);
  });

  it('returns null for empty or invalid input', () => {
    expect(computeAgeYears('')).toBeNull();
    expect(computeAgeYears('not-a-date')).toBeNull();
    expect(computeAgeYears('2020-13-40')).toBeNull();
  });
});
