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
    vi.spyOn(helpdeskService, 'getReport').mockResolvedValueOnce(baseReport);
    vi.spyOn(helpdeskService, 'messagesAfter').mockResolvedValueOnce([
      baseReport.messages[0]!,
      {
        id: 2,
        body: 'ردّ الدعم',
        createdAt: '2026-12-10T10:02:00.000Z',
        author: 'SUPPORT',
        authorName: HELPDESK_SUPPORT_SIGNATURE_AR,
        fileIds: [],
      },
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
});
