import { readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HELP_EXEMPT_ROUTES, HELP_SCREENS, screenKeyFor } from './help-keys';

const APP_DIR = resolve(__dirname, '../../../apps/web/src/app');

function pages(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? pages(join(dir, e.name)) : e.name === 'page.tsx' ? [join(dir, e.name)] : [],
  );
}

/** apps/web/src/app/(app)/casework/groups/[id]/page.tsx → /casework/groups/[id] */
function routeOf(file: string): string {
  const segments = relative(APP_DIR, file)
    .split(sep)
    .slice(0, -1)
    .filter((s) => !/^\(.*\)$/.test(s));
  return '/' + segments.join('/');
}

describe('help keys', () => {
  it('every app page has a help key', () => {
    const missing = pages(APP_DIR)
      .map(routeOf)
      .filter((r) => !HELP_EXEMPT_ROUTES.includes(r) && !r.split('/').includes('print'))
      .filter((r) => !(r in HELP_SCREENS));
    expect(missing).toEqual([]);
  });

  it('has no key for a page that does not exist', () => {
    const routes = new Set(pages(APP_DIR).map(routeOf));
    expect(Object.keys(HELP_SCREENS).filter((r) => !routes.has(r))).toEqual([]);
  });

  it('screen keys are unique', () => {
    const keys = Object.values(HELP_SCREENS);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('screenKeyFor', () => {
  it('matches a path to its key, with any segment for [id]', () => {
    expect(screenKeyFor('/data/grades/import')).toBe('grades.import');
    expect(screenKeyFor('/casework/groups/42')).toBe('groups.detail');
    expect(screenKeyFor('/admin/diagnoses/7/rules')).toBe('admin.diagnoses.rules');
    expect(screenKeyFor('/')).toBe('home');
  });

  it('prefers the static route over a dynamic one', () => {
    expect(screenKeyFor('/data/grades/grid')).toBe('grades.grid');
    expect(screenKeyFor('/admin/cards/new')).toBe('admin.cards.edit');
  });

  it('is null for unknown paths and print pages', () => {
    expect(screenKeyFor('/nope')).toBeNull();
    expect(screenKeyFor('/planning/journal/print/annual')).toBeNull();
    expect(screenKeyFor('/program/week/print')).toBeNull();
  });
});
