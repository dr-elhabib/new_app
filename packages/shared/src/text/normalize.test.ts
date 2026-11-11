import { describe, expect, it } from 'vitest';
import { normalizeArabic, normalizeName } from './normalize';

describe('normalizeArabic & normalizeName', () => {
  it('normalises names ignoring diacritics and hyphens', () => {
    expect(normalizeName('إِبْراهيم  بن-علي')).toBe(normalizeName('ابراهيم بن علي'));
  });

  it('removes tatweel and normalises taa marbuta to haa', () => {
    expect(normalizeArabic('فاطمـــة')).toBe(normalizeArabic('فاطمه'));
  });

  it('normalises alif maqsurah to yaa', () => {
    expect(normalizeArabic('مصطفى')).toBe('مصطفي');
  });

  it('converts Arabic-Indic digits to ascii digits', () => {
    expect(normalizeArabic('٢٠٢٦')).toBe('2026');
  });
});
