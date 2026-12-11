import { describe, expect, it } from 'vitest';
import { UserRole } from './domain/enums';
import { groupMenu, MENU_GROUP_LABELS, menuFor } from './menu';

describe('menuFor', () => {
  it('gives primary advisers the five primary items and help', () => {
    expect(menuFor('ADVISER', 'PRIMARY').map((i) => i.labelAr)).toEqual([
      'الرئيسية',
      'التلاميذ',
      'الأقسام',
      'الأساتذة',
      'النقاط',
      'تحليل النتائج',
      'مسار المتابعة',
      'الوثائق',
      'بلاغاتي',
      'المساعدة',
    ]);
  });

  it('gives lycée advisers the university item and middle-school advisers none', () => {
    expect(menuFor('ADVISER', 'SECONDARY').some((i) => i.key === 'university')).toBe(true);
    expect(menuFor('ADVISER', 'MIDDLE').some((i) => i.key === 'university')).toBe(false);
  });

  it('gives admins the members item', () => {
    expect(menuFor('ADMIN', null).map((i) => i.labelAr)).toContain('الأعضاء');
  });

  it('includes dev-todos and audit-log in the dev-monitoring group for ADMIN role', () => {
    const adminMenu = menuFor(UserRole.ADMIN, null);
    expect(adminMenu).toContainEqual(
      expect.objectContaining({
        key: 'dev-todos',
        href: '/admin/dev-todos',
        available: true,
        group: 'dev-monitoring',
      }),
    );
    expect(adminMenu).toContainEqual(
      expect.objectContaining({
        key: 'audit-log',
        href: '/admin/audit-log',
        available: true,
        group: 'dev-monitoring',
      }),
    );
    expect(adminMenu).toContainEqual(
      expect.objectContaining({
        key: 'settings',
        group: 'admin-settings',
      }),
    );
  });

  it('marks available items in menus', () => {
    expect(
      menuFor('ADMIN', null)
        .filter((i) => i.available)
        .map((i) => i.key),
    ).toEqual([
      'home',
      'members',
      'school-years',
      'announcements',
      'diagnoses',
      'diagnosis-resources',
      'reference-cards',
      'card-lookups',
      'specialties',
      'orientation-profiles',
      'dev-todos',
      'audit-log',
      'helpdesk-reports',
      'helpdesk-chats',
      'help',
    ]);
    expect(
      menuFor('ADVISER', 'PRIMARY')
        .filter((i) => i.available)
        .map((i) => i.key),
    ).toEqual(['home', 'students', 'classes', 'professors', 'grades', 'term-analysis', 'documents', 'helpdesk', 'help']);
    for (const menu of [menuFor('ADVISER', 'MIDDLE'), menuFor('ADVISER', 'SECONDARY')]) {
      expect(menu.filter((i) => i.available).map((i) => i.key)).toEqual([
        'home',
        'students',
        'classes',
        'professors',
        'grades',
        'desires',
        'program',
        'journal',
        'interviews',
        'catalogue',
        'follow-ups',
        'groups',
        'cards',
        'orientation',
        'review-cards',
        'documents',
        'helpdesk',
        'help',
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
    expect(href('ADVISER', 'catalogue')).toBe('/casework/catalogue');
    expect(href('ADVISER', 'journal')).toBe('/planning/journal');
    expect(href('ADVISER', 'orientation')).toBe('/analyses');
    expect(href('ADVISER', 'desires')).toBe('/orientation/desires');
    expect(href('ADMIN', 'reference-cards')).toBe('/admin/cards');
    expect(href('ADMIN', 'diagnoses')).toBe('/admin/diagnoses');
    expect(href('ADMIN', 'audit-log')).toBe('/admin/audit-log');
    expect(href('ADMIN', 'help')).toBe('/admin/help');
    expect(href('ADMIN', 'home')).toBe('/admin');
    expect(href('ADVISER', 'help')).toBe('/help');
    expect(href('ADVISER', 'home')).toBe('/');
  });

  it('is empty for an adviser without a school type', () => {
    expect(menuFor('ADVISER', null)).toEqual([]);
  });
});

describe('menu groups', () => {
  it('defines origin project group names', () => {
    expect(MENU_GROUP_LABELS.school).toBe('تسجيل بيانات');
    expect(MENU_GROUP_LABELS.casework).toBe('المتابعة والإرشاد');
    expect(MENU_GROUP_LABELS.planning).toBe('التخطيط والمتابعة');
    expect(MENU_GROUP_LABELS.support).toBe('الدعم والمساعدة');
  });

  it('gives every item a group with an Arabic label', () => {
    for (const item of [...menuFor('ADMIN', null), ...menuFor('ADVISER', 'SECONDARY')]) {
      expect(Object.keys(MENU_GROUP_LABELS)).toContain(item.group);
    }
  });

  it('groups items in first-seen order and drops empty groups', () => {
    const menu = menuFor('ADVISER', 'MIDDLE');
    const groups = groupMenu(menu);
    expect(groups.map((g) => g.group)).toEqual([
      'main',
      'school',
      'planning',
      'casework',
      'support',
    ]);
    for (const group of groups) {
      expect(group.items.length).toBeGreaterThan(0);
      expect(group.items.map((i) => i.key)).toEqual(
        menu.filter((i) => i.group === group.group).map((i) => i.key),
      );
    }
    expect(groups.flatMap((g) => g.items.map((i) => i.key)).sort()).toEqual(
      menu.map((i) => i.key).sort(),
    );
  });

  it('puts casework routes together for the secondary adviser', () => {
    const groups = groupMenu(menuFor('ADVISER', 'SECONDARY'));
    const school = groups.find((g) => g.group === 'school');
    expect(school?.items.map((i) => i.key)).toContain('desires');
    const casework = groups.find((g) => g.group === 'casework');
    expect(casework?.items.map((i) => i.key)).toEqual(
      expect.arrayContaining(['interviews', 'catalogue', 'orientation']),
    );
  });

  it('prefixes routes with their parent group slugs (/data, /planning, /casework)', () => {
    const menu = menuFor('ADVISER', 'SECONDARY');
    const byKey = Object.fromEntries(menu.map((i) => [i.key, i.href]));

    expect(byKey.students).toBe('/data/students');
    expect(byKey.classes).toBe('/data/classes');
    expect(byKey.professors).toBe('/data/professors');
    expect(byKey.grades).toBe('/data/grades');
    expect(byKey.journal).toBe('/planning/journal');
    expect(byKey.cards).toBe('/casework/cards');
  });

  it('separates admin menu into app management, guidance, orientation, dev-monitoring, settings, and support', () => {
    const groups = groupMenu(menuFor(UserRole.ADMIN, null));
    expect(groups.map((g) => g.group)).toEqual([
      'main',
      'admin',
      'admin-guidance',
      'admin-orientation',
      'dev-monitoring',
      'admin-settings',
      'support',
    ]);
    expect(MENU_GROUP_LABELS.admin).toBe('إدارة التطبيق');
    expect(MENU_GROUP_LABELS['admin-guidance']).toBe('التشخيص والبطاقات');
    expect(MENU_GROUP_LABELS['admin-orientation']).toBe('التوجيه والتخصصات');
    expect(MENU_GROUP_LABELS['dev-monitoring']).toBe('التطوير والمراقبة');
    expect(MENU_GROUP_LABELS['admin-settings']).toBe('الإعدادات');
  });
});
