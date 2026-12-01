import { describe, expect, it } from 'vitest';
import { isOfficialReportKind, officialReportQuerySchema } from './official-report';

describe('isOfficialReportKind', () => {
  it('accepts the three official kinds', () => {
    expect(isOfficialReportKind('monthly')).toBe(true);
    expect(isOfficialReportKind('term')).toBe(true);
    expect(isOfficialReportKind('annual')).toBe(true);
  });

  it('rejects journal-only kinds', () => {
    expect(isOfficialReportKind('daily')).toBe(false);
    expect(isOfficialReportKind('weekly')).toBe(false);
  });
});

describe('officialReportQuerySchema', () => {
  it('allows an empty query', () => {
    expect(officialReportQuerySchema.parse({})).toEqual({});
  });

  it('trims the period', () => {
    expect(officialReportQuerySchema.parse({ period: ' 2026-11 ' })).toEqual({ period: '2026-11' });
  });

  it('rejects an empty or overlong period', () => {
    expect(officialReportQuerySchema.safeParse({ period: '' }).success).toBe(false);
    expect(officialReportQuerySchema.safeParse({ period: 'x'.repeat(11) }).success).toBe(false);
  });
});
