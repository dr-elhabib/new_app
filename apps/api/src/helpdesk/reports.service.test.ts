import { describe, expect, it, vi } from 'vitest';
import { type AuthPrincipal, ErrorCode, UserRole } from '@oriachad/shared';
import type { DevTodosAdminService } from '../admin/dev-todos.service';
import type { Database } from '../db/client';
import type { NotificationsService } from '../notifications/notifications.service';
import { HelpdeskConfig } from './helpdesk-config';
import type { HelpdeskFilesService } from './helpdesk-files.service';
import type { HelpdeskReportsRepository, ReportWithAdviser } from './reports.repository';
import { HelpdeskReportsService } from './reports.service';

const admin: AuthPrincipal = {
  userId: 1,
  adviserId: 1,
  role: UserRole.ADMIN,
  status: 'ACTIVE',
  schoolType: null,
  yearId: null,
};

function makeReportRow(overrides: Partial<ReportWithAdviser['report']> = {}): ReportWithAdviser {
  const now = new Date('2026-12-10T10:00:00.000Z');
  return {
    report: {
      id: 7,
      adviserUserId: 10,
      subject: 'مشكلة في النقاط',
      description: 'لا تحفظ النقاط عند التعديل',
      status: 'OPEN',
      captureLevel: 'FULL',
      screenshotFileId: null,
      snapshotFileId: 1,
      route: '/data/grades',
      helpScreenKey: 'grades.board',
      appVersion: '0.4.0',
      errorCodes: ['UNKNOWN'],
      devTodoId: null,
      solvedAt: null,
      lastMessageAt: now,
      adviserLastReadAt: now,
      adminLastReadAt: now,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    },
    adviser: { id: 10, fullName: 'مستشار', establishmentName: 'ثانوية' },
  };
}

describe('HelpdeskReportsService', () => {
  it('createDevTodo builds title and link from the report', async () => {
    const repo = {
      findReportWithAdviserByIdForAdmin: vi.fn().mockResolvedValue(makeReportRow()),
      setDevTodoId: vi.fn().mockResolvedValue(undefined),
      markAdminRead: vi.fn().mockResolvedValue(undefined),
      listMessages: vi.fn().mockResolvedValue([]),
    } as unknown as HelpdeskReportsRepository;
    const devTodos = {
      create: vi.fn().mockResolvedValue({ id: 99 }),
    } as unknown as DevTodosAdminService;

    const service = new HelpdeskReportsService(
      {} as Database,
      repo,
      new HelpdeskConfig(),
      {} as HelpdeskFilesService,
      {} as NotificationsService,
      devTodos,
    );

    await service.createDevTodo(admin, 7);

    expect(devTodos.create).toHaveBeenCalledWith(1, {
      title: 'مشكلة في النقاط',
      description: 'لا تحفظ النقاط عند التعديل\n\n— بلاغ الدعم #7: /admin/helpdesk/reports/7',
      type: 'bug',
      priority: 'medium',
      initialStatus: 'reported',
    });
    expect(repo.setDevTodoId).toHaveBeenCalledWith(expect.anything(), 7, 99, expect.any(Date));
  });

  it('createDevTodo throws CONFLICT when devTodoId is already set', async () => {
    const repo = {
      findReportWithAdviserByIdForAdmin: vi
        .fn()
        .mockResolvedValue(makeReportRow({ devTodoId: 55 })),
    } as unknown as HelpdeskReportsRepository;

    const service = new HelpdeskReportsService(
      {} as Database,
      repo,
      new HelpdeskConfig(),
      {} as HelpdeskFilesService,
      {} as NotificationsService,
      {} as DevTodosAdminService,
    );

    await expect(service.createDevTodo(admin, 7)).rejects.toMatchObject({
      code: ErrorCode.CONFLICT,
    });
  });
});
