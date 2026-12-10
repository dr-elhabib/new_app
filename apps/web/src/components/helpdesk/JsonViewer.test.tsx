import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CaptureLevel, type HelpdeskSnapshot } from '@oriachad/shared';
import { JsonViewer } from './JsonViewer';

const snapshot: HelpdeskSnapshot = {
  schemaVersion: 1,
  captureLevel: CaptureLevel.FULL,
  capturedAt: '2026-12-10T10:00:00.000Z',
  app: { version: '0.4.0' },
  user: { id: 1, role: 'ADVISER', establishmentId: null, schoolType: 'SECONDARY' },
  context: {
    url: '/data/grades',
    route: '/data/grades',
    helpScreenKey: 'grades.board',
    selectedSchoolYearId: 1,
    online: true,
  },
  environment: {
    userAgent: 'UA',
    language: 'ar',
    timeZone: 'Africa/Algiers',
    viewport: { w: 1280, h: 720, dpr: 1 },
  },
  requests: [
    {
      at: '2026-12-10T10:00:00.000Z',
      method: 'GET',
      path: '/ok',
      status: 200,
      durationMs: 10,
      errorCode: null,
      requestId: null,
    },
    {
      at: '2026-12-10T10:00:01.000Z',
      method: 'POST',
      path: '/fail',
      status: 500,
      durationMs: 25,
      errorCode: 'UNKNOWN',
      requestId: null,
    },
  ],
  errors: [],
  offline: { pendingCasework: 0 },
  truncated: false,
};

describe('JsonViewer', () => {
  it('highlights failing requests and downloads the snapshot', async () => {
    const createUrl = vi.fn().mockReturnValue('blob:mock');
    const revokeUrl = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createUrl, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeUrl, configurable: true });

    const user = userEvent.setup();
    const { container } = render(
      <JsonViewer snapshot={snapshot} downloadName="report-1.json" />,
    );

    const failingItems = container.querySelectorAll('[data-failing="true"]');
    expect(failingItems).toHaveLength(1);
    expect(failingItems[0]!.textContent).toContain('/fail');

    await user.click(screen.getByRole('button', { name: 'تنزيل JSON' }));
    expect(createUrl).toHaveBeenCalledTimes(1);
    expect(revokeUrl).toHaveBeenCalledWith('blob:mock');
  });
});
