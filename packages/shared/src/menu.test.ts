import { describe, expect, it } from 'vitest';
import { menuFor } from './menu';

describe('menuFor', () => {
  it('gives primary advisers the five primary items', () => {
    expect(menuFor('ADVISER', 'PRIMARY').map((i) => i.labelAr)).toEqual([
      'الرئيسية',
      'التلاميذ',
      'تحليل النتائج',
      'مسار المتابعة',
      'الوثائق',
    ]);
  });

  it('gives lycée advisers the university item and middle-school advisers none', () => {
    expect(menuFor('ADVISER', 'SECONDARY').some((i) => i.key === 'university')).toBe(true);
    expect(menuFor('ADVISER', 'MIDDLE').some((i) => i.key === 'university')).toBe(false);
  });

  it('gives admins the members item', () => {
    expect(menuFor('ADMIN', null).map((i) => i.labelAr)).toContain('الأعضاء');
  });

  it('marks available items in menus', () => {
    expect(menuFor('ADMIN', null).filter((i) => i.available).map((i) => i.key)).toEqual([
      'home',
      'members',
      'school-years',
    ]);
    for (const menu of [
      menuFor('ADVISER', 'PRIMARY'),
      menuFor('ADVISER', 'MIDDLE'),
      menuFor('ADVISER', 'SECONDARY'),
    ]) {
      expect(menu.filter((i) => i.available).map((i) => i.key)).toEqual(['home', 'students']);
      expect(menu.filter((i) => !i.available).every((i) => i.href === '/soon')).toBe(true);
    }
  });

  it('is empty for an adviser without a school type', () => {
    expect(menuFor('ADVISER', null)).toEqual([]);
  });
});
