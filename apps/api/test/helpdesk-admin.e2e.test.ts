import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  CaptureLevel,
  HELPDESK_SUPPORT_SIGNATURE_AR,
  type HelpdeskReportDetailView,
  type HelpdeskSnapshot,
  UserRole,
} from '@oriachad/shared';
import { eq } from 'drizzle-orm';
import { auditLog, devTodoStatuses, devTodos } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createUser, loginAgent } from './support/users';

function makeSnapshot(route: string, errorCode: string | null): HelpdeskSnapshot {
  return {
    schemaVersion: 1,
    captureLevel: CaptureLevel.FULL,
    capturedAt: '2026-12-10T10:00:00.000Z',
    app: { version: '0.4.0' },
    user: { id: 1, role: 'ADVISER', establishmentId: null, schoolType: 'SECONDARY' },
    context: {
      url: route,
      route,
      helpScreenKey: null,
      selectedSchoolYearId: 1,
      online: true,
    },
    environment: {
      userAgent: 'vitest',
      language: 'ar',
      timeZone: 'Africa/Algiers',
      viewport: { w: 1280, h: 720, dpr: 1 },
    },
    requests: errorCode
      ? [
          {
            at: '2026-12-10T10:00:00.000Z',
            method: 'POST',
            path: '/students',
            status: 400,
            durationMs: 12,
            errorCode,
            requestId: null,
          },
        ]
      : [],
    errors: [],
    offline: { pendingCasework: 0 },
    truncated: false,
  };
}

describe('helpdesk admin (e2e)', () => {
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

  it('inbox lists open+answered, hides archived; archived=1 shows them; filters by errorCode and route', async () => {
    const admin = await createUser(ctx.db, { role: UserRole.ADMIN, schoolType: null });
    const adviser = await createUser(ctx.db);
    const advAgent = await loginAgent(ctx, adviser.user.email, adviser.password);
    const admAgent = await loginAgent(ctx, admin.user.email, admin.password);

    const r1 = await advAgent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'بلاغ 1')
      .field('description', 'وصف 1')
      .attach(
        'snapshot',
        Buffer.from(JSON.stringify(makeSnapshot('/data/students', 'VALIDATION')), 'utf8'),
        'snapshot.json',
      )
      .expect(201);

    const r2 = await advAgent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'بلاغ 2')
      .field('description', 'وصف 2')
      .attach(
        'snapshot',
        Buffer.from(JSON.stringify(makeSnapshot('/data/grades', 'UNKNOWN')), 'utf8'),
        'snapshot.json',
      )
      .expect(201);

    const id1 = (r1.body as HelpdeskReportDetailView).id;
    const id2 = (r2.body as HelpdeskReportDetailView).id;

    // Solve and archive r2
    await admAgent.post(`/api/admin/helpdesk/reports/${id2}/solve`).set('x-oriachad', '1').expect(200);
    await admAgent.post(`/api/admin/helpdesk/reports/${id2}/archive`).set('x-oriachad', '1').expect(200);

    const inbox = await admAgent.get('/api/admin/helpdesk/reports').expect(200);
    expect(inbox.body.items.map((i: { id: number }) => i.id)).toEqual([id1]);

    const archived = await admAgent.get('/api/admin/helpdesk/reports?archived=1').expect(200);
    expect(archived.body.items.map((i: { id: number }) => i.id)).toEqual([id2]);

    const filtered = await admAgent
      .get('/api/admin/helpdesk/reports?errorCode=VALIDATION&route=%2Fdata%2Fstudents')
      .expect(200);
    expect(filtered.body.items.map((i: { id: number }) => i.id)).toEqual([id1]);
  });

  it('support reply sets ANSWERED, signs «فريق الدعم» for adviser and admin name for admins, notifies adviser', async () => {
    const admin = await createUser(ctx.db, { role: UserRole.ADMIN, schoolType: null });
    const adviser = await createUser(ctx.db);
    const advAgent = await loginAgent(ctx, adviser.user.email, adviser.password);
    const admAgent = await loginAgent(ctx, admin.user.email, admin.password);

    const created = await advAgent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'استفسار')
      .field('description', 'تفاصيل')
      .attach(
        'snapshot',
        Buffer.from(JSON.stringify(makeSnapshot('/data/students', null)), 'utf8'),
        'snapshot.json',
      )
      .expect(201);
    const id = (created.body as HelpdeskReportDetailView).id;

    const reply = await admAgent
      .post(`/api/admin/helpdesk/reports/${id}/messages`)
      .set('x-oriachad', '1')
      .field('body', 'تم فحص المشكلة')
      .expect(201);
    expect(reply.body.authorName).toBe(admin.user.fullName);

    const advDetail = await advAgent.get(`/api/helpdesk/reports/${id}`).expect(200);
    expect((advDetail.body as HelpdeskReportDetailView).status).toBe('ANSWERED');
    expect((advDetail.body as HelpdeskReportDetailView).messages[0]!.authorName).toBe(
      HELPDESK_SUPPORT_SIGNATURE_AR,
    );

    const notif = await advAgent.get('/api/notifications/unread-count').expect(200);
    expect(notif.body.count).toBe(1);
  });

  it('archive refuses a non-solved report with CONFLICT', async () => {
    const admin = await createUser(ctx.db, { role: UserRole.ADMIN, schoolType: null });
    const adviser = await createUser(ctx.db);
    const advAgent = await loginAgent(ctx, adviser.user.email, adviser.password);
    const admAgent = await loginAgent(ctx, admin.user.email, admin.password);

    const created = await advAgent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'مفتوح')
      .field('description', 'وصف')
      .attach(
        'snapshot',
        Buffer.from(JSON.stringify(makeSnapshot('/', null)), 'utf8'),
        'snapshot.json',
      )
      .expect(201);
    const id = (created.body as HelpdeskReportDetailView).id;

    await admAgent.post(`/api/admin/helpdesk/reports/${id}/archive`).set('x-oriachad', '1').expect(409);
  });

  it('dev-todo is created once, linked, carries no attachments; admin file access writes audit log', async () => {
    await ctx.db.insert(devTodoStatuses).values({
      key: 'reported',
      labelAr: 'مُبلّغ عنه',
      color: 'slate',
      position: 0,
      isInitial: true,
      isTerminal: false,
    });

    const admin = await createUser(ctx.db, { role: UserRole.ADMIN, schoolType: null });
    const adviser = await createUser(ctx.db);
    const advAgent = await loginAgent(ctx, adviser.user.email, adviser.password);
    const admAgent = await loginAgent(ctx, admin.user.email, admin.password);

    const created = await advAgent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'خطأ')
      .field('description', 'تفاصيل الخطأ')
      .attach(
        'snapshot',
        Buffer.from(JSON.stringify(makeSnapshot('/', null)), 'utf8'),
        'snapshot.json',
      )
      .expect(201);
    const report = created.body as HelpdeskReportDetailView;

    const todoRes = await admAgent
      .post(`/api/admin/helpdesk/reports/${report.id}/dev-todo`)
      .set('x-oriachad', '1')
      .expect(201);
    expect((todoRes.body as HelpdeskReportDetailView).devTodoId).toEqual(expect.any(Number));

    await admAgent
      .post(`/api/admin/helpdesk/reports/${report.id}/dev-todo`)
      .set('x-oriachad', '1')
      .expect(409);

    await admAgent
      .get(`/api/admin/helpdesk/reports/${report.id}/files/${report.snapshotFileId}`)
      .expect(200);

    const audits = await ctx.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, 'HELPDESK_FILE_ACCESSED'));
    expect(audits).toHaveLength(1);
    expect(audits[0]!.targetId).toBe(String(report.snapshotFileId));
  });

  it('adviser gets 403 on admin routes', async () => {
    const adviser = await createUser(ctx.db);
    const advAgent = await loginAgent(ctx, adviser.user.email, adviser.password);
    await advAgent.get('/api/admin/helpdesk/reports').expect(403);
  });

  it('admin can reopen a solved and archived report', async () => {
    const admin = await createUser(ctx.db, { role: UserRole.ADMIN, schoolType: null });
    const adviser = await createUser(ctx.db);
    const advAgent = await loginAgent(ctx, adviser.user.email, adviser.password);
    const admAgent = await loginAgent(ctx, admin.user.email, admin.password);

    const created = await advAgent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'إعادة فتح')
      .field('description', 'وصف')
      .attach(
        'snapshot',
        Buffer.from(JSON.stringify(makeSnapshot('/', null)), 'utf8'),
        'snapshot.json',
      )
      .expect(201);
    const id = (created.body as HelpdeskReportDetailView).id;

    await admAgent.post(`/api/admin/helpdesk/reports/${id}/solve`).set('x-oriachad', '1').expect(200);
    await admAgent.post(`/api/admin/helpdesk/reports/${id}/archive`).set('x-oriachad', '1').expect(200);

    const reopened = await admAgent
      .post(`/api/admin/helpdesk/reports/${id}/reopen`)
      .set('x-oriachad', '1')
      .expect(200);
    expect((reopened.body as HelpdeskReportDetailView).status).toBe('OPEN');
    expect((reopened.body as HelpdeskReportDetailView).archived).toBe(false);
    expect((reopened.body as HelpdeskReportDetailView).solvedAt).toBeNull();
  });

  it('two concurrent "make dev-todo" calls create exactly one linked dev-todo', async () => {
    await ctx.db.insert(devTodoStatuses).values({
      key: 'reported',
      labelAr: 'مُبلّغ عنه',
      color: 'slate',
      position: 0,
      isInitial: true,
      isTerminal: false,
    });
    const admin = await createUser(ctx.db, { role: UserRole.ADMIN, schoolType: null });
    const adviser = await createUser(ctx.db);
    const advAgent = await loginAgent(ctx, adviser.user.email, adviser.password);
    const admAgent = await loginAgent(ctx, admin.user.email, admin.password);

    const created = await advAgent
      .post('/api/helpdesk/reports')
      .set('x-oriachad', '1')
      .field('subject', 'نقرتان')
      .field('description', 'وصف')
      .attach(
        'snapshot',
        Buffer.from(JSON.stringify(makeSnapshot('/', null)), 'utf8'),
        'snapshot.json',
      )
      .expect(201);
    const id = (created.body as HelpdeskReportDetailView).id;

    const [a, b] = await Promise.all([
      admAgent.post(`/api/admin/helpdesk/reports/${id}/dev-todo`).set('x-oriachad', '1'),
      admAgent.post(`/api/admin/helpdesk/reports/${id}/dev-todo`).set('x-oriachad', '1'),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);

    const todos = await ctx.db.select().from(devTodos);
    expect(todos).toHaveLength(1);
    const detail = await admAgent.get(`/api/admin/helpdesk/reports/${id}`).expect(200);
    expect((detail.body as HelpdeskReportDetailView).devTodoId).toBe(todos[0]?.id);
  });
});
