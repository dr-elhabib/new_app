import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CaptureLevel, type HelpdeskSnapshot, type SessionInfo, UserRole } from '@oriachad/shared';
import * as captureMod from '@/lib/helpdesk/capture-screenshot';
import * as snapshotMod from '@/lib/helpdesk/snapshot';
import { helpdeskService } from '@/services/helpdesk.service';
import { SupportFloatingWidget } from './SupportFloatingWidget';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/data/grades',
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
  requests: [],
  errors: [],
  offline: { pendingCasework: 0 },
  truncated: false,
};

describe('SupportFloatingWidget', () => {
  it('shows report and chat choices and opens each flow', async () => {
    vi.spyOn(snapshotMod, 'buildSnapshot').mockResolvedValueOnce(mockSnapshot);
    vi.spyOn(captureMod, 'captureScreenshot').mockResolvedValueOnce(null);
    vi.spyOn(helpdeskService, 'getChat').mockResolvedValue({ messages: [] });

    const user = userEvent.setup();
    render(<SupportFloatingWidget session={session} />);

    await user.click(screen.getByRole('button', { name: 'الدعم والمساعدة' }));
    expect(screen.getByRole('menuitem', { name: /الإبلاغ عن مشكلة/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /محادثة فريق الدعم/ })).toBeInTheDocument();

    await user.click(screen.getByRole('menuitem', { name: /محادثة فريق الدعم/ }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'تصغير المحادثة' }));
    await user.click(screen.getByRole('button', { name: 'الدعم والمساعدة' }));
    await user.click(screen.getByRole('menuitem', { name: /الإبلاغ عن مشكلة/ }));
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
  });
});
