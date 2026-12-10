import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const replaceMock = vi.fn();
const sessionState: { session: unknown } = { session: null };

vi.mock('@/lib/session', () => ({
  useSession: () => ({ session: sessionState.session, reload: vi.fn() }),
  getSelectedYearId: () => null,
  logout: vi.fn(),
  setSelectedYearId: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin',
}));
vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn().mockResolvedValue([]),
  ApiClientError: class extends Error {},
}));

const { AdminShell } = await import('./AdminShell');

const adminSession = {
  user: {
    id: 1,
    fullName: 'مدير النظام',
    role: 'ADMIN',
    schoolType: null,
    status: 'ACTIVE',
  },
  currentYearId: 1,
  subscription: null,
};

const adviserSession = {
  user: {
    id: 2,
    fullName: 'أمين المستشار',
    role: 'ADVISER',
    schoolType: 'MIDDLE',
    status: 'ACTIVE',
  },
  currentYearId: 1,
  subscription: null,
};

describe('AdminShell', () => {
  beforeEach(() => {
    replaceMock.mockReset();
  });

  it('renders admin header with notification bell and without adviser-only tools (quick actions, year selector, search)', () => {
    sessionState.session = adminSession;
    render(<AdminShell>محتوى الإدارة</AdminShell>);

    expect(screen.getByText('محتوى الإدارة')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /أوريٌاشاد/ })).toHaveAttribute('href', '/admin');
    expect(screen.queryByRole('toolbar', { name: 'شريط الوصول السريع' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('البحث العام (Ctrl+K)')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /الإشعارات/ })).toBeInTheDocument();
  });

  it('omits establishment link from admin user menu and keeps profile & help links', async () => {
    sessionState.session = adminSession;
    const user = userEvent.setup();
    render(<AdminShell>محتوى الإدارة</AdminShell>);

    await user.click(screen.getByRole('button', { name: 'قائمة الحساب' }));

    expect(await screen.findByRole('menuitem', { name: 'الملف الشخصي' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('menuitem', { name: 'دليل الاستخدام والمساعدة' })).toHaveAttribute('href', '/help');
    expect(screen.queryByRole('menuitem', { name: 'إعدادات المؤسسة' })).not.toBeInTheDocument();
  });

  it('redirects ADVISER users to / and does not render admin children', async () => {
    sessionState.session = adviserSession;
    render(<AdminShell>محتوى سري</AdminShell>);

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/'));
    expect(screen.queryByText('محتوى سري')).not.toBeInTheDocument();
  });
});
