import { describe, expect, it } from 'vitest';
import { formatDateRangeAr, formatDateTimeAr, formatDayAr, formatPercentAr } from './dashboard-format';

describe('dashboard formatting', () => {
  it('formats a day in Arabic (Algeria)', () => {
    expect(formatDayAr('2026-11-13')).toMatch(/2026/);
    expect(formatDayAr('2026-11-13')).not.toMatch(/undefined|Invalid/);
  });

  it('formats a range with both endpoints', () => {
    const text = formatDateRangeAr('2026-11-09', '2026-11-15');
    expect(text).toMatch(/9/);
    expect(text).toMatch(/15/);
  });

  it('formats percentages with a percent sign and Latin digits', () => {
    expect(formatPercentAr(40)).toBe('40%');
    expect(formatPercentAr(100)).toBe('100%');
  });
});

describe('formatDateTimeAr', () => {
  it('formats a timestamp with its date and time, and keeps an invalid value as is', () => {
    const text = formatDateTimeAr('2026-12-04T10:30:00');
    expect(text).toContain('10:30');
    expect(text.length).toBeGreaterThan('10:30'.length);
    expect(formatDateTimeAr('not-a-date')).toBe('not-a-date');
  });
});
