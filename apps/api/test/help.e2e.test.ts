import { HELP_SCREENS } from '@oriachad/shared';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { helpArticles } from '../src/db/schema/index';
import { seedHelp } from '../src/db/seeds/help';
import { createTestApp, type TestApp } from './support/app';
import { createEstablishment, createUser, loginAgent } from './support/users';

describe('Help and about (2.28)', () => {
  let t: TestApp;
  let establishmentId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);
    await seedHelp(t.db);
  });

  async function as(role: 'ADMIN' | 'ADVISER', status: 'ACTIVE' | 'PENDING' = 'ACTIVE'): Promise<Agent> {
    const { user, password } = await createUser(t.db, {
      role,
      status,
      establishmentId,
      ...(role === 'ADVISER' ? { schoolType: 'SECONDARY' as const } : {}),
    });
    return loginAgent(t, user.email, password);
  }

  it('article by screenKey grades.import', async () => {
    const adviser = await as('ADVISER');
    const res = await adviser.get('/api/help?screenKey=grades.import');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ screenKey: 'grades.import' });
    expect(res.body.titleAr.length).toBeGreaterThan(0);
    expect(res.body.bodyMd.length).toBeGreaterThan(20);
    expect((await adviser.get('/api/help?screenKey=no.such.screen')).status).toBe(404);
  });

  it('search "شطب" finds the students article, ignoring Arabic spelling variants', async () => {
    const adviser = await as('ADVISER');
    const res = await adviser.get(`/api/help/search?q=${encodeURIComponent('شطب')}`);
    expect(res.status).toBe(200);
    expect(res.body.map((a: { screenKey: string }) => a.screenKey)).toContain('students.list');
    // Alef variants and diacritics normalise: "إستيراد" finds "استيراد".
    const variant = await adviser.get(`/api/help/search?q=${encodeURIComponent('إستيراد')}`);
    expect(variant.body.length).toBeGreaterThan(0);
    expect((await adviser.get('/api/help/search?q=')).body).toEqual([]);
  });

  it('a pending user can read sign-up help', async () => {
    const pending = await as('ADVISER', 'PENDING');
    expect((await pending.get('/api/help?screenKey=auth.pending')).status).toBe(200);
  });

  it('about returns version and the changelog, without signing in', async () => {
    const res = await t.http().get('/api/about');
    expect(res.status).toBe(200);
    expect(res.body.version).toMatch(/^\d+\.\d+\.\d+/);
    expect(Array.isArray(res.body.changelog)).toBe(true);
    expect(res.body.changelog.length).toBeGreaterThan(0);
    expect(res.body.changelog[0].version).toMatch(/^\d+\.\d+\.\d+/);
    expect(res.body.changelog[0].itemsAr.length).toBeGreaterThan(0);
  });

  it('seed covers every help key, once', async () => {
    await seedHelp(t.db);
    const rows = await t.db.select().from(helpArticles);
    expect(rows.map((r) => r.screenKey).sort()).toEqual(Object.values(HELP_SCREENS).sort());
    expect(rows.every((r) => r.slug.length > 0 && r.keywords.length > 0)).toBe(true);
  });

  it('admin edits articles; advisers cannot', async () => {
    const admin = await as('ADMIN');
    const created = await admin.post('/api/admin/help').send({
      slug: 'faq-dates',
      titleAr: 'كيف أغيّر التواريخ؟',
      bodyMd: 'من البرنامج السنوي اسحب الشريط.',
      category: 'FAQ',
      keywords: ['تواريخ'],
    });
    expect(created.status).toBe(201);
    expect(created.body.screenKey).toBeNull();

    const updated = await admin.put(`/api/admin/help/${created.body.id}`).send({
      slug: 'faq-dates',
      titleAr: 'كيف أغيّر تواريخ النشاط؟',
      bodyMd: 'من البرنامج السنوي اسحب الشريط.',
      category: 'FAQ',
      keywords: ['تواريخ'],
    });
    expect(updated.body.titleAr).toBe('كيف أغيّر تواريخ النشاط؟');
    const dup = await admin.post('/api/admin/help').send({ slug: 'faq-dates', titleAr: 'x', bodyMd: 'y', category: 'FAQ', keywords: [] });
    expect(dup.status).toBe(409);

    expect((await admin.get('/api/admin/help')).body.length).toBeGreaterThan(Object.keys(HELP_SCREENS).length);
    expect((await admin.delete(`/api/admin/help/${created.body.id}`)).status).toBe(204);

    const adviser = await as('ADVISER');
    expect((await adviser.get('/api/admin/help')).status).toBe(403);
    expect((await adviser.post('/api/admin/help').send({})).status).toBe(403);
  });
});
