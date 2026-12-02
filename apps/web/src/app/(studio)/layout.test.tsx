import { AccountStatus, SchoolType, UserRole, type SessionInfo } from '@oriachad/shared';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StudioLayout from './layout';

const replaceMock = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

const ACTIVE_ADVISER: SessionInfo = {
  user: {
    id: 7,
    fullName: 'أمين المستشار',
    email: 'adviser@example.test',
    phone: '0550000000',
    role: UserRole.ADVISER,
    status: AccountStatus.ACTIVE,
    schoolType: SchoolType.MIDDLE,
    establishmentId: 3,
  },
  currentYearId: 1,
  subscription: null,
};

let currentSession: SessionInfo | null = ACTIVE_ADVISER;
vi.mock('@/lib/session', () => ({
  useSession: () => ({ session: currentSession, reload: vi.fn() }),
}));

const shellSpy = vi.fn();
const notificationBellSpy = vi.fn();
const announcementPopupSpy = vi.fn();
const yearSelectorSpy = vi.fn();
const commandPaletteSpy = vi.fn();

vi.mock('@/components/shell/AppShell', () => ({
  AppShell: () => {
    shellSpy();
    return null;
  },
}));
vi.mock('@/components/shell/NotificationBell', () => ({
  NotificationBell: () => {
    notificationBellSpy();
    return null;
  },
}));
vi.mock('@/components/announcements/AnnouncementPopup', () => ({
  AnnouncementPopup: () => {
    announcementPopupSpy();
    return null;
  },
}));
vi.mock('@/components/shell/YearSelector', () => ({
  YearSelector: () => {
    yearSelectorSpy();
    return null;
  },
}));
vi.mock('@/components/odoo/CommandPalette', () => ({
  CommandPalette: () => {
    commandPaletteSpy();
    return null;
  },
}));

describe('StudioLayout', () => {
  beforeEach(() => {
    currentSession = ACTIVE_ADVISER;
    vi.clearAllMocks();
  });

  it('renders children alone without the app shell or any shell data widgets', () => {
    render(
      <StudioLayout>
        <main>محتوى الاستوديو</main>
      </StudioLayout>,
    );

    expect(screen.getByText('محتوى الاستوديو')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(shellSpy).not.toHaveBeenCalled();
    expect(notificationBellSpy).not.toHaveBeenCalled();
    expect(announcementPopupSpy).not.toHaveBeenCalled();
    expect(yearSelectorSpy).not.toHaveBeenCalled();
    expect(commandPaletteSpy).not.toHaveBeenCalled();
  });

  it('redirects pending or admin users and hides children until active adviser session is ready', () => {
    currentSession = {
      ...ACTIVE_ADVISER,
      user: { ...ACTIVE_ADVISER.user, status: AccountStatus.PENDING },
    };
    const { rerender } = render(
      <StudioLayout>
        <div>محتوى الاستوديو</div>
      </StudioLayout>,
    );
    expect(screen.queryByText('محتوى الاستوديو')).not.toBeInTheDocument();
    expect(replaceMock).toHaveBeenCalledWith('/pending');

    replaceMock.mockClear();
    currentSession = {
      ...ACTIVE_ADVISER,
      user: { ...ACTIVE_ADVISER.user, role: UserRole.ADMIN },
    };
    rerender(
      <StudioLayout>
        <div>محتوى الاستوديو</div>
      </StudioLayout>,
    );
    expect(screen.queryByText('محتوى الاستوديو')).not.toBeInTheDocument();
    expect(replaceMock).toHaveBeenCalledWith('/admin');
  });
});
