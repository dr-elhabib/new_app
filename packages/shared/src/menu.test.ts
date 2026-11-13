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
      'reference-cards',
      'diagnoses',
      'school-years',
    ]);
    expect(menuFor('ADVISER', 'PRIMARY').filter((i) => i.available).map((i) => i.key)).toEqual([
      'home',
      'students',
    ]);
    for (const menu of [menuFor('ADVISER', 'MIDDLE'), menuFor('ADVISER', 'SECONDARY')]) {
      expect(menu.filter((i) => i.available).map((i) => i.key)).toEqual([
        'home',
        'students',
        'program',
        'interviews',
        'journal',
        'orientation',
      ]);
    }
    for (const menu of [
      menuFor('ADMIN', null),
      menuFor('ADVISER', 'PRIMARY'),
      menuFor('ADVISER', 'MIDDLE'),
      menuFor('ADVISER', 'SECONDARY'),
    ]) {
      expect(menu.filter((i) => !i.available).every((i) => i.href === '/soon')).toBe(true);
    }
  });

  it('links each shipped module to its page', () => {
    const href = (role: 'ADMIN' | 'ADVISER', key: string) =>
      menuFor(role, role === 'ADMIN' ? null : 'SECONDARY').find((i) => i.key === key)?.href;
    expect(href('ADVISER', 'program')).toBe('/program/year');
    expect(href('ADVISER', 'interviews')).toBe('/casework/interviews');
    expect(href('ADVISER', 'journal')).toBe('/journal');
    expect(href('ADVISER', 'orientation')).toBe('/analyses');
    expect(href('ADMIN', 'reference-cards')).toBe('/admin/cards');
    expect(href('ADMIN', 'diagnoses')).toBe('/admin/diagnoses');
  });

  it('is empty for an adviser without a school type', () => {
    expect(menuFor('ADVISER', null)).toEqual([]);
  });
});
