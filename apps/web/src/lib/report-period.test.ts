import { describe, expect, it } from 'vitest';
import { formatReportPeriodAr, previousYearLabel } from './report-period';

describe('report period labels', () => {
  it('formats a month with Algerian month names', () => {
    expect(formatReportPeriodAr('monthly', '2026-11')).toBe('نوفمبر 2026');
    expect(formatReportPeriodAr('monthly', '2027-02')).toBe('فيفري 2027');
  });

  it('formats terms', () => {
    expect(formatReportPeriodAr('term', 'T1')).toBe('الفصل الأول');
    expect(formatReportPeriodAr('term', 'T2')).toBe('الفصل الثاني');
    expect(formatReportPeriodAr('term', 'T3')).toBe('الفصل الثالث');
  });

  it('formats the school year', () => {
    expect(formatReportPeriodAr('annual', '2026/2027')).toBe('السنة الدراسية 2026/2027');
  });

  it('computes the previous school year', () => {
    expect(previousYearLabel('2026/2027')).toBe('2025/2026');
    expect(previousYearLabel('garbage')).toBe('garbage');
  });
});
