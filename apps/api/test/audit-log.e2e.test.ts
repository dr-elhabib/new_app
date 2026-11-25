import { desc } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { auditLog } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('admin audit log', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    await createEstablishment(t.db);
    await createCurrentYear(t);
  });

  it('forbids advisers from reading the audit log', async () => {
    const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE' });
    const agent = await loginAgent(t, user.email, password);

    const res = await agent.get('/api/admin/audit-log').set('x-oriachad', '1');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('records failed login attempts without storing password or email in meta', async () => {
    const { user } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      email: 'audit.login@test.local',
    });

    const badRes = await t
      .http()
      .post('/api/auth/login')
      .set('x-oriachad', '1')
      .send({ email: user.email, password: 'WrongPassword123!' });
    expect(badRes.status).toBe(401);

    const rows = await t.db.select().from(auditLog).orderBy(desc(auditLog.id)).limit(5);
    const failed = rows.find((r) => r.action === 'AUTH_LOGIN_FAILED');
    expect(failed).toBeDefined();
    expect(failed?.actorUserId).toBe(user.id);
    expect(failed?.meta).not.toContain('WrongPassword123!');
    expect(failed?.meta).not.toContain('audit.login@test.local');
  });

  it('records admin mutations and exposes filtered, paginated audit entries to admin', async () => {
    const { user: adminUser, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const admin = await loginAgent(t, adminUser.email, adminPass);

    const createAudienceRes = await admin
      .post('/api/admin/audiences')
      .set('x-oriachad', '1')
      .send({ nameAr: 'تلاميذ السنة الأولى' });
    expect(createAudienceRes.status).toBe(201);

    const createHelpRes = await admin
      .post('/api/admin/help')
      .set('x-oriachad', '1')
      .send({
        slug: 'audit-help-test',
        titleAr: 'دليل المراجعة',
        bodyMd: 'محتوى تجريبي',
        category: 'FAQ',
        keywords: ['مراجعة'],
      });
    expect(createHelpRes.status).toBe(201);

    const listRes = await admin
      .get('/api/admin/audit-log')
      .query({ action: 'AUDIENCE_CREATED', page: 1, pageSize: 10 })
      .set('x-oriachad', '1');

    expect(listRes.status).toBe(200);
    expect(listRes.body.total).toBe(1);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.items[0]?.action).toBe('AUDIENCE_CREATED');
    expect(listRes.body.items[0]?.targetType).toBe('audience');

    const allRes = await admin
      .get('/api/admin/audit-log')
      .query({ q: 'HELP_ARTICLE', page: 1, pageSize: 10 })
      .set('x-oriachad', '1');
    expect(allRes.status).toBe(200);
    expect(allRes.body.items.some((item: { action: string }) => item.action === 'HELP_ARTICLE_CREATED')).toBe(
      true,
    );
  });
});
