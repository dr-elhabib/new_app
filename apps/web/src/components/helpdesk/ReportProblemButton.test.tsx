import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CaptureLevel, type HelpdeskSnapshot, type SessionInfo, UserRole } from '@oriachad/shared';
import * as captureMod from '@/lib/helpdesk/capture-screenshot';
import * as snapshotMod from '@/lib/helpdesk/snapshot';
import { ReportProblemButton } from './ReportProblemButton';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

const session: SessionInfo = {
  user: {
    id: 10,
    fullName: 'مستشار',
    email: 'a@b.c',
    phone: '055',
    role: UserRole.ADVISER,
    status: 'ACTIVE',
    schoolType: 'SECONDARY',
    establishmentId: 1,
    canEditPastYears: false,
  },
  currentYearId: 1,
  subscription: null,
};

const mockSnapshot: HelpdeskSnapshot = {
  schemaVersion: 1,
  captureLevel: CaptureLevel.FULL,
  capturedAt: '2026-12-10T10:00:00.000Z',
  app: { version: '0.4.0' },
  user: { id: 10, role: 'ADVISER', establishmentId: 1, schoolType: 'SECONDARY' },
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

describe('ReportProblemButton', () => {
  it('captures before the dialog opens', async () => {
    let resolveCapture!: (b: Blob | null) => void;
    const capturePromise = new Promise<Blob | null>((r) => {
      resolveCapture = r;
    });
    const buildSpy = vi.spyOn(snapshotMod, 'buildSnapshot').mockResolvedValueOnce(mockSnapshot);
    const captureSpy = vi
      .spyOn(captureMod, 'captureScreenshot')
      .mockReturnValueOnce(capturePromise);

    const user = userEvent.setup();
    render(<ReportProblemButton session={session} />);

    await user.click(screen.getByRole('button', { name: 'الإبلاغ عن مشكلة' }));

    expect(buildSpy).toHaveBeenCalledTimes(1);
    expect(captureSpy).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    resolveCapture(null);
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
  });

  it('tells the adviser when the report could not be prepared', async () => {
    vi.spyOn(snapshotMod, 'buildSnapshot').mockRejectedValueOnce(new Error('boom'));

    const user = userEvent.setup();
    render(<ReportProblemButton session={session} />);
    await user.click(screen.getByRole('button', { name: 'الإبلاغ عن مشكلة' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('تعذّر تجهيز البلاغ');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
