import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const useSessionMock = vi.fn();

vi.mock('@/lib/session', () => ({
  useSession: () => useSessionMock(),
  getSelectedYearId: () => null,
  logout: vi.fn(),
  setSelectedYearId: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/profile',
}));
vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn().mockResolvedValue([]),
  ApiClientError: class extends Error {},
}));

const { RoleShell } = await import('./RoleShell');

describe('RoleShell', () => {
  beforeEach(() => {
    useSessionMock.mockReset();
  });

  it('renders AdminShell for ADMIN without calling useSession a second time', () => {
    useSessionMock.mockReturnValue({
      session: {
        user: { id: 1, fullName: 'مدير النظام', role: 'ADMIN', schoolType: null, status: 'ACTIVE' },
        currentYearId: 1,
        subscription: null,
      },
      reload: vi.fn(),
    });

    render(<RoleShell>محتوى مشترك</RoleShell>);
    expect(screen.getByText('محتوى مشترك')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /أوريٌاشاد/ })).toHaveAttribute('href', '/admin');
    expect(useSessionMock).toHaveBeenCalledTimes(1);
  });

  it('renders AppShell for ADVISER without calling useSession a second time', () => {
    useSessionMock.mockReturnValue({
      session: {
        user: { id: 2, fullName: 'أمين المستشار', role: 'ADVISER', schoolType: 'MIDDLE', status: 'ACTIVE' },
        currentYearId: 1,
        subscription: null,
      },
      reload: vi.fn(),
    });

    render(<RoleShell>محتوى مشترك</RoleShell>);
    expect(screen.getByText('محتوى مشترك')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /أوريٌاشاد/ })).toHaveAttribute('href', '/');
    expect(useSessionMock).toHaveBeenCalledTimes(1);
  });
});
