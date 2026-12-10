import { Suspense } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CaptureLevel,
  type HelpdeskReportDetailView,
  HelpdeskReportStatus,
  type HelpdeskSnapshot,
} from '@oriachad/shared';
import { adminHelpdeskService } from '@/services/admin-helpdesk.service';
import AdminHelpdeskReportDetailPage from './page';

const baseReport: HelpdeskReportDetailView = {
  id: 7,
  subject: 'مشكلة',
  description: 'وصف',
  status: HelpdeskReportStatus.OPEN,
  lastMessageAt: '2026-12-10T10:00:00.000Z',
  unread: false,
  archived: false,
  adviser: { id: 10, fullName: 'مستشار', establishmentName: 'ثانوية' },
  createdAt: '2026-12-10T10:00:00.000Z',
  captureLevel: CaptureLevel.FULL,
  route: '/data/grades',
  helpScreenKey: 'grades.board',
  appVersion: '0.4.0',
  errorCodes: [],
  screenshotFileId: null,
  snapshotFileId: 1,
  devTodoId: null,
  solvedAt: null,
  messages: [],
};

const snapshot: HelpdeskSnapshot = {
  schemaVersion: 1,
  captureLevel: CaptureLevel.FULL,
  capturedAt: '2026-12-10T10:00:00.000Z',
  app: { version: '0.4.0' },
  user: { id: 10, role: 'ADVISER', establishmentId: null, schoolType: 'SECONDARY' },
  context: {
    url: '/',
    route: '/',
    helpScreenKey: 'home',
    selectedSchoolYearId: 1,
    online: true,
  },
  environment: {
    userAgent: 'UA',
    language: 'ar',
    timeZone: 'Africa/Algiers',
    viewport: { w: 1280, h: 720, dpr: 1 },
  },
  requests: [],
  errors: [],
  offline: { pendingCasework: 0 },
  truncated: false,
};

describe('AdminHelpdeskReportDetailPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hides archive until SOLVED and dev-todo button turns into a link after creation', async () => {
    vi.spyOn(adminHelpdeskService, 'getReport').mockResolvedValueOnce(baseReport);
    vi.spyOn(adminHelpdeskService, 'fetchSnapshot').mockResolvedValueOnce(snapshot);
    vi.spyOn(adminHelpdeskService, 'solve').mockResolvedValueOnce({
      ...baseReport,
      status: HelpdeskReportStatus.SOLVED,
    });
    vi.spyOn(adminHelpdeskService, 'createDevTodo').mockResolvedValueOnce({
      ...baseReport,
      status: HelpdeskReportStatus.SOLVED,
      devTodoId: 42,
    });

    const user = userEvent.setup();
    const params = Object.assign(Promise.resolve({ id: '7' }), {
      status: 'fulfilled',
      value: { id: '7' },
    });
    render(
      <Suspense fallback={null}>
        <AdminHelpdeskReportDetailPage params={params} />
      </Suspense>,
    );

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'تم الحل' })).toBeInTheDocument(),
    );
    expect(screen.queryByRole('button', { name: 'أرشفة' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'تم الحل' }));
    expect(await screen.findByRole('button', { name: 'أرشفة' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'إنشاء مهمة تطوير' }));
    const link = await screen.findByRole('link', { name: /عرض المهمة/ });
    expect(link).toHaveAttribute('href', '/admin/dev-todos/42');
  });
});
