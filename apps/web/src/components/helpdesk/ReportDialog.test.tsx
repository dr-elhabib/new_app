import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CaptureLevel, type HelpdeskSnapshot } from '@oriachad/shared';
import { ReportDialog } from './ReportDialog';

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

describe('ReportDialog', () => {
  it('shows fallback picker when screenshot is null', () => {
    render(
      <ReportDialog
        open
        onClose={vi.fn()}
        snapshot={snapshot}
        screenshot={null}
        onSuccess={vi.fn()}
      />,
    );
    expect(screen.getByText('تعذّر التقاط الصورة — يمكنك إرفاق صورة')).toBeInTheDocument();
  });

  it('blocks submit with empty subject', async () => {
    const user = userEvent.setup();
    render(
      <ReportDialog
        open
        onClose={vi.fn()}
        snapshot={snapshot}
        screenshot={null}
        onSuccess={vi.fn()}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'إرسال البلاغ' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
