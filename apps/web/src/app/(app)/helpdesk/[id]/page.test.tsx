import { Suspense } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CaptureLevel,
  HELPDESK_SUPPORT_SIGNATURE_AR,
  type HelpdeskReportDetailView,
  HelpdeskReportStatus,
} from '@oriachad/shared';
import { helpdeskService } from '@/services/helpdesk.service';
import HelpdeskReportDetailPage from './page';

const baseReport: HelpdeskReportDetailView = {
  id: 5,
  subject: 'مشكلة',
  description: 'وصف',
  status: HelpdeskReportStatus.OPEN,
  lastMessageAt: '2026-12-10T10:00:00.000Z',
  unread: false,
  archived: false,
  adviser: null,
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
  messages: [
    {
      id: 1,
      body: 'أولى',
      createdAt: '2026-12-10T10:01:00.000Z',
      author: 'ADVISER',
      authorName: 'مستشار',
      fileIds: [],
    },
  ],
};

describe('HelpdeskReportDetailPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    Object.defineProperty(document, 'visibilityState', {
      value: 'visible',
      configurable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('thread page appends polled messages without duplicates', async () => {
    const supportReply = {
      id: 2,
      body: 'ردّ الدعم',
      createdAt: '2026-12-10T10:02:00.000Z',
      author: 'SUPPORT' as const,
      authorName: HELPDESK_SUPPORT_SIGNATURE_AR,
      fileIds: [],
    };
    // After a support reply the page reloads the report, which by then holds both messages.
    vi.spyOn(helpdeskService, 'getReport')
      .mockResolvedValueOnce(baseReport)
      .mockResolvedValue({
        ...baseReport,
        status: HelpdeskReportStatus.ANSWERED,
        messages: [baseReport.messages[0]!, supportReply],
      });
    vi.spyOn(helpdeskService, 'messagesAfter').mockResolvedValueOnce([
      baseReport.messages[0]!,
      supportReply,
    ]);

    const params = Object.assign(Promise.resolve({ id: '5' }), {
      status: 'fulfilled',
      value: { id: '5' },
    });
    render(
      <Suspense fallback={null}>
        <HelpdeskReportDetailPage params={params} />
      </Suspense>,
    );

    await waitFor(() => expect(screen.getByText('أولى')).toBeInTheDocument());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    await waitFor(() => expect(screen.getByText('ردّ الدعم')).toBeInTheDocument());
    expect(screen.getAllByText('أولى')).toHaveLength(1);
  });

  it('shows a status the admin changed without writing (30 s refresh)', async () => {
    vi.spyOn(helpdeskService, 'getReport')
      .mockResolvedValueOnce(baseReport)
      .mockResolvedValue({
        ...baseReport,
        status: HelpdeskReportStatus.SOLVED,
        solvedAt: '2026-12-10T11:00:00.000Z',
      });
    vi.spyOn(helpdeskService, 'messagesAfter').mockResolvedValue([]);

    const params = Object.assign(Promise.resolve({ id: '5' }), {
      status: 'fulfilled',
      value: { id: '5' },
    });
    render(
      <Suspense fallback={null}>
        <HelpdeskReportDetailPage params={params} />
      </Suspense>,
    );
    await waitFor(() => expect(screen.getByText('أولى')).toBeInTheDocument());
    expect(screen.queryByText(/تم إغلاق هذا البلاغ كمحلول/)).not.toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });

    await waitFor(() =>
      expect(screen.getByText(/تم إغلاق هذا البلاغ كمحلول/)).toBeInTheDocument(),
    );
  });
});
