import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CaptureLevel,
  HelpdeskReportStatus,
  type HelpdeskReportDetailView,
  type HelpdeskSnapshot,
} from '@oriachad/shared';
import { helpdeskService } from './helpdesk.service';

const mockDetail: HelpdeskReportDetailView = {
  id: 1,
  subject: 'مشكلة',
  description: 'وصف',
  status: HelpdeskReportStatus.OPEN,
  lastMessageAt: '2026-12-10T10:00:00.000Z',
  unread: false,
  archived: false,
  adviser: { id: 10, fullName: 'مستشار', establishmentName: null },
  createdAt: '2026-12-10T10:00:00.000Z',
  captureLevel: CaptureLevel.FULL,
  route: '/data/students',
  helpScreenKey: 'students.list',
  appVersion: '0.4.0',
  errorCodes: [],
  screenshotFileId: 2,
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
    url: '/data/students',
    route: '/data/students',
    helpScreenKey: 'students.list',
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

describe('helpdeskService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('createReport sends subject, description, snapshot.json and screenshot.jpg', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(mockDetail), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const screenshot = new Blob(['jpg'], { type: 'image/jpeg' });
    const res = await helpdeskService.createReport(
      { subject: 'مشكلة', description: 'وصف' },
      snapshot,
      screenshot,
    );
    expect(res).toEqual(mockDetail);

    const [, init] = fetchMock.mock.calls[0]!;
    const form = init!.body as FormData;
    expect(form.get('subject')).toBe('مشكلة');
    expect(form.get('description')).toBe('وصف');
    expect((form.get('snapshot') as File).name).toBe('snapshot.json');
    expect((form.get('screenshot') as File).name).toBe('screenshot.jpg');
  });

  it('createReport omits screenshot when null', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ...mockDetail, screenshotFileId: null }), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await helpdeskService.createReport(
      { subject: 'مشكلة', description: 'وصف' },
      snapshot,
      null,
    );

    const [, init] = fetchMock.mock.calls[0]!;
    const form = init!.body as FormData;
    expect(form.get('screenshot')).toBeNull();
  });
});
