import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CaptureLevel, type HelpdeskSnapshot, UserRole } from '@oriachad/shared';
import { eq } from 'drizzle-orm';
import { helpdeskReportMessages, helpdeskReports } from '../src/db/schema/index';
import { HelpdeskJobs } from '../src/helpdesk/helpdesk.jobs';
import { MailService } from '../src/mail/mail.service';
import { createTestApp, type TestApp } from './support/app';
import { createUser, loginAgent } from './support/users';

const snapshot: HelpdeskSnapshot = {
  schemaVersion: 1,
  captureLevel: CaptureLevel.FULL,
  capturedAt: '2026-12-10T10:00:00.000Z',
  app: { version: '0.4.0' },
  user: { id: 1, role: 'ADVISER', establishmentId: null, schoolType: 'SECONDARY' },
  context: {
    url: '/',
    route: '/',
    helpScreenKey: 'home',
    selectedSchoolYearId: 1,
    online: true,
  },
  environment: {
    userAgent: 'vitest',
    language: 'ar',
    timeZone: 'Africa/Algiers',
    viewport: { w: 1280, h: 720, dpr: 1 },
  },
  requests: [],
  errors: [],
  offline: { pendingCasework: 0 },
  truncated: false,
};

describe('helpdesk jobs (e2e)', () => {
  let ctx: TestApp;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await ctx.reset();
    vi.restoreAllMocks();
  });

  it('emails once for a support reply unread after 1h; skips when read; two replies within 1h send one email', async () => {
    const admin = await createUser(ctx.db, { role: UserRole.ADMIN, schoolType: null });
    const adviser = await createUser(ctx.db);
    const advAgent = await loginAgent(ctx, adviser.user.email, adviser.password);
    const admAgent = await loginAgent(ctx, admin.user.email, admin.password);

    const created = await advAgent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'تذكير')
      .field('description', 'وصف')
      .attach('snapshot', Buffer.from(JSON.stringify(snapshot), 'utf8'), 'snapshot.json')
      .expect(201);
    const reportId = created.body.id as number;

    await admAgent
      .post(`/api/admin/helpdesk/reports/${reportId}/messages`)
      .set('x-oriachad', '1')
      .field('body', 'رد 1')
      .expect(201);
    await admAgent
      .post(`/api/admin/helpdesk/reports/${reportId}/messages`)
      .set('x-oriachad', '1')
      .field('body', 'رد 2')
      .expect(201);

    const twoHoursLater = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const mail = ctx.app.get(MailService);
    const sendSpy = vi.spyOn(mail, 'send').mockResolvedValue(undefined);
    const jobs = ctx.app.get(HelpdeskJobs);

    expect(await jobs.runEmailOnce(twoHoursLater)).toBe(1);
    expect(sendSpy).toHaveBeenCalledTimes(1);
    // The link must be absolute so it can be opened from a mail client.
    expect(sendSpy.mock.calls[0]?.[0].text).toContain(`http://localhost:3000/helpdesk/${reportId}`);
    // Second run: siblings already marked emailedAt
    expect(await jobs.runEmailOnce(twoHoursLater)).toBe(0);

    // New reply, but adviser reads the report before job runs
    await admAgent
      .post(`/api/admin/helpdesk/reports/${reportId}/messages`)
      .set('x-oriachad', '1')
      .field('body', 'رد 3')
      .expect(201);
    await advAgent.get(`/api/helpdesk/reports/${reportId}`).expect(200);

    expect(await jobs.runEmailOnce(twoHoursLater)).toBe(0);
  });

  it('archives SOLVED after 90 days only', async () => {
    const adviser = await createUser(ctx.db);
    const advAgent = await loginAgent(ctx, adviser.user.email, adviser.password);

    const make = async (subject: string) => {
      const res = await advAgent
        .post('/api/helpdesk/reports')
        .set('x-oriachad', '1')
        .field('subject', subject)
        .field('description', 'وصف')
        .attach('snapshot', Buffer.from(JSON.stringify(snapshot), 'utf8'), 'snapshot.json')
        .expect(201);
      return res.body.id as number;
    };

    const id89 = await make('89d');
    const id90 = await make('90d');
    const idOpen200 = await make('open200d');

    const now = new Date('2026-12-10T12:00:00.000Z');
    const d89 = new Date(now.getTime() - 89 * 24 * 60 * 60 * 1000);
    const d90 = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const d200 = new Date(now.getTime() - 200 * 24 * 60 * 60 * 1000);

    await ctx.db
      .update(helpdeskReports)
      .set({ status: 'SOLVED', solvedAt: d89 })
      .where(eq(helpdeskReports.id, id89));
    await ctx.db
      .update(helpdeskReports)
      .set({ status: 'SOLVED', solvedAt: d90 })
      .where(eq(helpdeskReports.id, id90));
    await ctx.db
      .update(helpdeskReports)
      .set({ status: 'OPEN', createdAt: d200 })
      .where(eq(helpdeskReports.id, idOpen200));

    const jobs = ctx.app.get(HelpdeskJobs);
    expect(await jobs.runArchiveOnce(now)).toBe(1);

    const [r89] = await ctx.db
      .select()
      .from(helpdeskReports)
      .where(eq(helpdeskReports.id, id89));
    const [r90] = await ctx.db
      .select()
      .from(helpdeskReports)
      .where(eq(helpdeskReports.id, id90));
    const [r200] = await ctx.db
      .select()
      .from(helpdeskReports)
      .where(eq(helpdeskReports.id, idOpen200));

    expect(r89!.archivedAt).toBeNull();
    expect(r90!.archivedAt).not.toBeNull();
    expect(r200!.archivedAt).toBeNull();
  });
});
