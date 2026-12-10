import { describe, expect, it } from 'vitest';
import { isAllowedStudioSource, safeBackHref, studioUrl } from './studio-url';

const paramsOf = (url: string) => new URL(url, 'http://app.test').searchParams;

describe('studioUrl', () => {
  it('builds the studio route with source, title, back and extra parameters', () => {
    const url = studioUrl('stats-students-list', '/statistics/students/breaks', 'المنقطعون', '/data/students', {
      detailHeader: 'الوضعية',
    });
    expect(url.startsWith('/documents/studio/stats-students-list?')).toBe(true);
    const params = paramsOf(url);
    expect(params.get('source')).toBe('/statistics/students/breaks');
    expect(params.get('title')).toBe('المنقطعون');
    expect(params.get('back')).toBe('/data/students');
    expect(params.get('detailHeader')).toBe('الوضعية');
  });

  it('defaults back to the documents center', () => {
    expect(paramsOf(studioUrl('cards-index', '/cards', 'فهرس')).get('back')).toBe('/documents');
  });

  it('never lets extra parameters override source, title or back', () => {
    const params = paramsOf(
      studioUrl('cards-index', '/cards', 'فهرس', '/casework/cards', {
        source: '/admin/users',
        title: 'x',
        back: 'https://evil.example',
      }),
    );
    expect(params.get('source')).toBe('/cards');
    expect(params.get('title')).toBe('فهرس');
    expect(params.get('back')).toBe('/casework/cards');
    expect(params.getAll('source')).toHaveLength(1);
  });
});

describe('safeBackHref', () => {
  it('keeps internal paths', () => {
    expect(safeBackHref('/casework/cards/12')).toBe('/casework/cards/12');
    expect(safeBackHref('/planning/journal?tab=reports')).toBe('/planning/journal?tab=reports');
  });

  it.each([null, '', 'https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', 'documents'])(
    'falls back to /documents for %s',
    (raw) => {
      expect(safeBackHref(raw)).toBe('/documents');
    },
  );
});

describe('isAllowedStudioSource', () => {
  it.each([
    '/program/year',
    '/program/week/3',
    '/cards',
    '/cards/11',
    '/journal/reports/daily?period=2026-11-30',
    '/interviews?limit=100',
    '/follow-ups?limit=100',
    '/statistics/general',
    '/statistics/students/mains',
    '/tasks/22',
    '/analyses/educational-organization/minutes/data?station=T1',
    '/analyses/educational-organization/group-request/data?station=T1',
  ])('accepts the source %s used by the studio links', (source) => {
    expect(isAllowedStudioSource(source)).toBe(true);
  });

  it.each([
    'https://evil.example/cards',
    '//evil.example/cards',
    'cards',
    '/admin/users',
    '/auth/me',
    '/cardsx',
    '/cards/../admin/users',
    '/cards/%2e%2e/admin/users',
    '/statistics',
  ])('rejects %s', (source) => {
    expect(isAllowedStudioSource(source)).toBe(false);
  });
});
