import { describe, expect, it } from 'vitest';
import { formatInterviewNumber } from './casework';

describe('casework domain', () => {
  it("formatInterviewNumber('2026/2027', 7) === '2026/2027-007'", () => {
    expect(formatInterviewNumber('2026/2027', 7)).toBe('2026/2027-007');
    expect(formatInterviewNumber('2026/2027', 42)).toBe('2026/2027-042');
    expect(formatInterviewNumber('2026/2027', 105)).toBe('2026/2027-105');
  });
});
