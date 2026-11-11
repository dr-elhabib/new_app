import { describe, expect, it } from 'vitest';
import { cellText, parseDecimal, parseDmyDate } from './parse';

describe('parseDecimal, parseDmyDate, cellText', () => {
  it('parses decimal numbers with comma and dot, rejects non-numeric', () => {
    expect(parseDecimal('12,50')).toBe(12.5);
    expect(parseDecimal(14)).toBe(14);
    expect(parseDecimal('')).toBeNull();
    expect(Number.isNaN(parseDecimal('غ'))).toBe(true);
  });

  it('parses DMY dates and validates calendar validity', () => {
    expect(parseDmyDate('05/03/2011')).toBe('2011-03-05');
    expect(parseDmyDate('31/02/2011')).toBeNull();
    expect(parseDmyDate(new Date(Date.UTC(2011, 2, 5)))).toBe('2011-03-05');
  });

  it('flattens ExcelJS richText, formulas, and cells', () => {
    expect(cellText({ richText: [{ text: 'رياض' }, { text: 'يات' }] })).toBe('رياضيات');
    expect(cellText({ formula: 'A1', result: 12 })).toBe('12');
  });
});
