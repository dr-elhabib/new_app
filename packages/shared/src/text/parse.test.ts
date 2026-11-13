import { describe, expect, it } from 'vitest';
import { cellText, parseDecimal, parseDmyDate, parseExcelDate } from './parse';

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

describe('parseExcelDate: Excel serials', () => {
  // Excel counts from 1899-12-30 for serials after the fake 29 Feb 1900.
  it('turns serial numbers into the date Excel shows', () => {
    expect(parseExcelDate(39448)).toBe('2008-01-01');
    expect(parseExcelDate(39500)).toBe('2008-02-22');
    expect(parseExcelDate('39500')).toBe('2008-02-22');
    expect(parseExcelDate(45292)).toBe('2024-01-01');
  });

  it('agrees with the same day written as text', () => {
    expect(parseExcelDate(39500)).toBe(parseExcelDate('22/02/2008'));
  });
});
