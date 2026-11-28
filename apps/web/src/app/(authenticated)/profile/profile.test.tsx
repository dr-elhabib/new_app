import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProfilePage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/profile',
  useSearchParams: () => new URLSearchParams(''),
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const mockReload = vi.fn();
vi.mock('@/lib/session', () => ({
  useSession: () => ({
    session: {
      user: {
        id: 1,
        fullName: 'أحمد بن علي',
        email: 'ahmed@school.dz',
        phone: '0550123456',
        role: 'ADVISER',
        status: 'ACTIVE',
        schoolType: 'SECONDARY',
        establishmentId: 10,
        canEditPastYears: false,
      },
      currentYearId: 1,
      subscription: {
        plan: 'ANNUAL',
        state: 'ACTIVE',
        endsOn: '2027-06-30',
        daysLeft: 220,
      },
    },
    reload: mockReload,
  }),
}));

vi.mock('@/components/ui/use-toast', () => ({
  toast: vi.fn(),
}));

describe('Personal Profile Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockResolvedValue({});
  });

  it('renders personal profile, subscription details, and link to establishment settings', () => {
    render(<ProfilePage />);

    expect(screen.getByText('الملف الشخصي وإعدادات الحساب')).toBeInTheDocument();
    expect(screen.getByDisplayValue('أحمد بن علي')).toBeInTheDocument();
    expect(screen.getByDisplayValue('ahmed@school.dz')).toBeInTheDocument();
    expect(screen.getByText('تفاصيل الاشتراك')).toBeInTheDocument();
    const estLinks = screen.getAllByRole('link', { name: /إعدادات المؤسسة/ });
    expect(estLinks[0]).toHaveAttribute('href', '/establishment');
  });

  it('submits personal info update to PATCH /auth/me and reloads session', async () => {
    const user = userEvent.setup();
    render(<ProfilePage />);

    const nameInput = screen.getByLabelText(/الاسم الكامل/);
    await user.clear(nameInput);
    await user.type(nameInput, 'محمد الصالح');

    await user.click(screen.getByRole('button', { name: 'حفظ الملف الشخصي' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/auth/me',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ fullName: 'محمد الصالح', phone: '0550123456' }),
        }),
      );
      expect(mockReload).toHaveBeenCalled();
    });
  });

  it('validates password mismatch before calling API and submits matching passwords', async () => {
    const user = userEvent.setup();
    render(<ProfilePage />);

    await user.type(screen.getByLabelText('كلمة المرور الحالية'), 'OldPass123');
    await user.type(screen.getByLabelText('كلمة المرور الجديدة'), 'NewPass123');
    await user.type(screen.getByLabelText('تأكيد كلمة المرور الجديدة'), 'Different1');

    await user.click(screen.getByRole('button', { name: 'تحديث كلمة المرور' }));
    expect(screen.getByText('كلمتا المرور غير متطابقتين')).toBeInTheDocument();
    expect(mockApiFetch).not.toHaveBeenCalled();

    const confirmInput = screen.getByLabelText('تأكيد كلمة المرور الجديدة');
    await user.clear(confirmInput);
    await user.type(confirmInput, 'NewPass123');

    await user.click(screen.getByRole('button', { name: 'تحديث كلمة المرور' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/auth/change-password',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ currentPassword: 'OldPass123', newPassword: 'NewPass123' }),
        }),
      );
    });
  });
});
