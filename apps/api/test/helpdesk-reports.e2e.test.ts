import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  CaptureLevel,
  type HelpdeskReportDetailView,
  type HelpdeskSnapshot,
  UserRole,
} from '@oriachad/shared';
import { eq } from 'drizzle-orm';
import { resetEnvCache } from '../src/config/env';
import { helpdeskReports } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { samples } from './support/sample-files';
import { createUser, loginAgent } from './support/users';

function makeSnapshot(overrides: Partial<HelpdeskSnapshot> = {}): HelpdeskSnapshot {
  return {
    schemaVersion: 1,
    captureLevel: CaptureLevel.FULL,
    capturedAt: '2026-12-10T10:00:00.000Z',
    app: { version: '0.4.0' },
    user: { id: 1, role: 'ADVISER', establishmentId: null, schoolType: 'SECONDARY' },
    context: {
      url: '/data/grades?q=Ali',
      route: '/data/grades',
      helpScreenKey: 'grades.board',
      selectedSchoolYearId: 1,
      online: true,
    },
    environment: {
      userAgent: 'vitest',
      language: 'ar',
      timeZone: 'Africa/Algiers',
      viewport: { w: 1280, h: 720, dpr: 1 },
    },
    requests: [
      {
        at: '2026-12-10T09:59:59.000Z',
        method: 'GET',
        path: '/grades?q=Ali',
        status: 500,
        durationMs: 100,
        errorCode: 'UNKNOWN',
        requestId: 'req-1',
        responseBody: { token: 'abc', nested: [{ password: 'p' }], ok: true },
      },
    ],
    errors: [],
    offline: { pendingCasework: 0 },
    truncated: false,
    ...overrides,
  };
}

describe('helpdesk reports (e2e)', () => {
  let ctx: TestApp;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await ctx.reset();
  });

  it('creates a report with snapshot and screenshot, status OPEN, admins notified', async () => {
    const admin = await createUser(ctx.db, { role: UserRole.ADMIN, schoolType: null });
    const adviser = await createUser(ctx.db);
    const agent = await loginAgent(ctx, adviser.user.email, adviser.password);
    const adminAgent = await loginAgent(ctx, admin.user.email, admin.password);

    const res = await agent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'مشكلة في النقاط')
      .field('description', 'لا تحفظ النقاط')
      .attach('snapshot', Buffer.from(JSON.stringify(makeSnapshot()), 'utf8'), 'snapshot.json')
      .attach('screenshot', samples.pngImage, 'screenshot.png')
      .expect(201);

    const body = res.body as HelpdeskReportDetailView;
    expect(body.status).toBe('OPEN');
    expect(body.appVersion).toBeTruthy();
    expect(body.errorCodes).toEqual(['UNKNOWN']);
    expect(body.screenshotFileId).toEqual(expect.any(Number));
    expect(body.snapshotFileId).toEqual(expect.any(Number));

    const notifCount = await adminAgent.get('/api/notifications/unread-count').expect(200);
    expect(notifCount.body.count).toBe(1);
  });

  it('creates a report without screenshot', async () => {
    const adviser = await createUser(ctx.db);
    const agent = await loginAgent(ctx, adviser.user.email, adviser.password);

    const res = await agent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'بدون صورة')
      .field('description', 'وصف')
      .attach('snapshot', Buffer.from(JSON.stringify(makeSnapshot()), 'utf8'), 'snapshot.json')
      .expect(201);

    expect((res.body as HelpdeskReportDetailView).screenshotFileId).toBeNull();
  });

  it('keeps the report when the screenshot is unusable (drops only the image)', async () => {
    const adviser = await createUser(ctx.db);
    const agent = await loginAgent(ctx, adviser.user.email, adviser.password);

    const res = await agent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'صورة تالفة')
      .field('description', 'وصف')
      .attach('snapshot', Buffer.from(JSON.stringify(makeSnapshot()), 'utf8'), 'snapshot.json')
      .attach('screenshot', Buffer.from('not an image'), 'screenshot.jpg')
      .expect(201);

    expect((res.body as HelpdeskReportDetailView).screenshotFileId).toBeNull();
    expect((res.body as HelpdeskReportDetailView).snapshotFileId).toEqual(expect.any(Number));
  });

  it('rejects an invalid snapshot with VALIDATION and rejects a PNG uploaded as snapshot', async () => {
    const adviser = await createUser(ctx.db);
    const agent = await loginAgent(ctx, adviser.user.email, adviser.password);

    await agent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'bad')
      .field('description', 'bad')
      .attach('snapshot', Buffer.from('{"schemaVersion":2}', 'utf8'), 'snapshot.json')
      .expect(400);

    await agent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'bad')
      .field('description', 'bad')
      .attach('snapshot', samples.pngImage, 'snapshot.png')
      .expect(400);
  });

  it('FULL never stores secrets', async () => {
    const adviser = await createUser(ctx.db);
    const agent = await loginAgent(ctx, adviser.user.email, adviser.password);

    const res = await agent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'أسرار')
      .field('description', 'اختبار')
      .attach('snapshot', Buffer.from(JSON.stringify(makeSnapshot()), 'utf8'), 'snapshot.json')
      .expect(201);

    const report = res.body as HelpdeskReportDetailView;
    const dl = await agent
      .get(`/api/helpdesk/reports/${report.id}/files/${report.snapshotFileId}`)
      .expect(200);

    const saved = JSON.parse(dl.text) as HelpdeskSnapshot;
    const reqBody = saved.requests[0]!.responseBody as {
      token: string;
      nested: Array<{ password: string }>;
      ok: boolean;
    };
    expect(reqBody.token).toBe('[redacted]');
    expect(reqBody.nested[0]!.password).toBe('[redacted]');
    expect(reqBody.ok).toBe(true);
  });

  it('TECHNICAL strips bodies the client sent', async () => {
    const prev = process.env.HELPDESK_CAPTURE_LEVEL;
    process.env.HELPDESK_CAPTURE_LEVEL = 'TECHNICAL';
    resetEnvCache();
    try {
      const adviser = await createUser(ctx.db);
      const agent = await loginAgent(ctx, adviser.user.email, adviser.password);

      const res = await agent
        .post('/api/helpdesk/reports')
        .set('x-oriachad', '1')
        .field('subject', 'تقني')
        .field('description', 'اختبار')
        .attach('snapshot', Buffer.from(JSON.stringify(makeSnapshot()), 'utf8'), 'snapshot.json')
        .expect(201);

      const report = res.body as HelpdeskReportDetailView;
      expect(report.captureLevel).toBe('TECHNICAL');

      const dl = await agent
        .get(`/api/helpdesk/reports/${report.id}/files/${report.snapshotFileId}`)
        .expect(200);
      const saved = JSON.parse(dl.text) as HelpdeskSnapshot;
      expect(saved.captureLevel).toBe('TECHNICAL');
      expect('responseBody' in saved.requests[0]!).toBe(false);
    } finally {
      if (prev === undefined) delete process.env.HELPDESK_CAPTURE_LEVEL;
      else process.env.HELPDESK_CAPTURE_LEVEL = prev;
      resetEnvCache();
    }
  });

  it('adviser reply keeps ANSWERED (only admins change status); adviser cannot solve', async () => {
    const adviser = await createUser(ctx.db);
    const agent = await loginAgent(ctx, adviser.user.email, adviser.password);

    const created = await agent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'رد')
      .field('description', 'وصف')
      .attach('snapshot', Buffer.from(JSON.stringify(makeSnapshot()), 'utf8'), 'snapshot.json')
      .expect(201);

    const id = (created.body as HelpdeskReportDetailView).id;
    await ctx.db
      .update(helpdeskReports)
      .set({ status: 'ANSWERED' })
      .where(eq(helpdeskReports.id, id));

    await agent
      .post(`/api/helpdesk/reports/${id}/messages`)
      .set('x-oriachad', '1')
      .field('body', 'شكراً، لكن لا تزال المشكلة قائمة')
      .expect(201);

    const afterReply = await agent.get(`/api/helpdesk/reports/${id}`).expect(200);
    expect((afterReply.body as HelpdeskReportDetailView).status).toBe('ANSWERED');

    await agent.post(`/api/helpdesk/reports/${id}/solve`).set('x-oriachad', '1').expect(404);
  });

  it('adviser reply on solved/archived report keeps SOLVED and archived', async () => {
    const adviser = await createUser(ctx.db);
    const agent = await loginAgent(ctx, adviser.user.email, adviser.password);

    const created = await agent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'مؤرشف')
      .field('description', 'وصف')
      .attach('snapshot', Buffer.from(JSON.stringify(makeSnapshot()), 'utf8'), 'snapshot.json')
      .expect(201);

    const id = (created.body as HelpdeskReportDetailView).id;
    await ctx.db
      .update(helpdeskReports)
      .set({ status: 'SOLVED', archivedAt: new Date('2026-01-01T00:00:00Z') })
      .where(eq(helpdeskReports.id, id));

    await agent
      .post(`/api/helpdesk/reports/${id}/messages`)
      .set('x-oriachad', '1')
      .field('body', 'عادت المشكلة')
      .expect(201);

    const detail = await agent.get(`/api/helpdesk/reports/${id}`).expect(200);
    expect((detail.body as HelpdeskReportDetailView).status).toBe('SOLVED');
    expect((detail.body as HelpdeskReportDetailView).archived).toBe(true);

    const list = await agent.get('/api/helpdesk/reports').expect(200);
    expect(list.body.items.map((i: { id: number }) => i.id)).not.toContain(id);
  });

  it('rejects a 4th image and messagesAfter returns only newer ids', async () => {
    const adviser = await createUser(ctx.db);
    const agent = await loginAgent(ctx, adviser.user.email, adviser.password);

    const created = await agent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'صور')
      .field('description', 'وصف')
      .attach('snapshot', Buffer.from(JSON.stringify(makeSnapshot()), 'utf8'), 'snapshot.json')
      .expect(201);
    const id = (created.body as HelpdeskReportDetailView).id;

    const tooMany = await agent
      .post(`/api/helpdesk/reports/${id}/messages`)
      .set('x-oriachad', '1')
      .field('body', 'أربع صور')
      .attach('images', samples.pngImage, '1.png')
      .attach('images', samples.pngImage, '2.png')
      .attach('images', samples.pngImage, '3.png')
      .attach('images', samples.pngImage, '4.png');
    expect(tooMany.status).toBeGreaterThanOrEqual(400);
    expect(tooMany.status).toBeLessThan(500);

    const m1 = await agent
      .post(`/api/helpdesk/reports/${id}/messages`)
      .set('x-oriachad', '1')
      .field('body', 'أولى')
      .expect(201);
    const m2 = await agent
      .post(`/api/helpdesk/reports/${id}/messages`)
      .set('x-oriachad', '1')
      .field('body', 'ثانية')
      .expect(201);

    const newer = await agent
      .get(`/api/helpdesk/reports/${id}/messages?after=${m1.body.id}`)
      .expect(200);
    expect(newer.body).toHaveLength(1);
    expect(newer.body[0].id).toBe(m2.body.id);
  });

  it("isolation: adviser B cannot reach adviser A's report or its files", async () => {
    const a = await createUser(ctx.db);
    const b = await createUser(ctx.db);
    const agentA = await loginAgent(ctx, a.user.email, a.password);
    const agentB = await loginAgent(ctx, b.user.email, b.password);

    const resA = await agentA
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'A')
      .field('description', 'A')
      .attach('snapshot', Buffer.from(JSON.stringify(makeSnapshot()), 'utf8'), 'snapshot.json')
      .expect(201);
    const reportA = resA.body as HelpdeskReportDetailView;

    const resB = await agentB
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'B')
      .field('description', 'B')
      .attach('snapshot', Buffer.from(JSON.stringify(makeSnapshot()), 'utf8'), 'snapshot.json')
      .expect(201);
    const reportB = resB.body as HelpdeskReportDetailView;

    await agentB.get(`/api/helpdesk/reports/${reportA.id}`).expect(404);
    await agentB.get(`/api/helpdesk/reports/${reportA.id}/messages`).expect(404);
    await agentB
      .post(`/api/helpdesk/reports/${reportA.id}/messages`)
      .set('x-oriachad', '1')
      .field('body', 'hack')
      .expect(404);
    await agentB
      .post(`/api/helpdesk/reports/${reportA.id}/solve`)
      .set('x-oriachad', '1')
      .expect(404);
    await agentB
      .get(`/api/helpdesk/reports/${reportA.id}/files/${reportA.snapshotFileId}`)
      .expect(404);
    await agentB
      .get(`/api/helpdesk/reports/${reportB.id}/files/${reportA.snapshotFileId}`)
      .expect(404);
  });

  it('admin cannot call adviser routes', async () => {
    const admin = await createUser(ctx.db, { role: UserRole.ADMIN, schoolType: null });
    const adminAgent = await loginAgent(ctx, admin.user.email, admin.password);
    await adminAgent.get('/api/helpdesk/reports').expect(403);
    await adminAgent.get('/api/helpdesk/config').expect(403);
  });
});
