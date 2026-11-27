import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EstablishmentSettingsPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/establishment',
  useSearchParams: () => new URLSearchParams(''),
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

vi.mock('@/components/ui/use-toast', () => ({
  toast: vi.fn(),
}));

const mockProfile = {
  establishmentName: 'ثانوية الشهيد رابح بيطاط',
  wilaya: 'الجزائر',
  schoolType: 'ثانوي',
  regime: 'EXTERNAT',
  phone: '021234567',
  email: 'contact@lycee-bitat.dz',
  address: 'نهج الشهداء، باب الزوار، الجزائر',
  logoFileId: 12,
  logoUrl: '/api/files/12',
  stampFileId: 13,
  stampUrl: '/api/files/13',
};

const mockStaff = [
  {
    id: 1,
    adviserId: 1,
    schoolYearId: 1,
    role: 'DIRECTOR',
    fullName: 'أحمد بلقاسم',
    phone: '0661234567',
    email: 'ahmed@lycee-bitat.dz',
    archivedAt: null,
    createdAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 2,
    adviserId: 1,
    schoolYearId: 1,
    role: 'SUPERVISOR_GENERAL',
    fullName: 'كريم زواوي',
    phone: '0551234567',
    email: 'karim@lycee-bitat.dz',
    archivedAt: null,
    createdAt: '2026-09-01T00:00:00.000Z',
  },
];

describe('Establishment Settings Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/profile') return mockProfile;
      if (url === '/staff') return mockStaff;
      if (url.includes('/archive')) return { success: true };
      return {};
    });
  });

  it('renders establishment details, staff list, and disables copy-from-previous when staff exists', async () => {
    render(<EstablishmentSettingsPage />);

    await waitFor(() => {
      expect(screen.getByText('ثانوية الشهيد رابح بيطاط')).toBeInTheDocument();
    });

    expect(screen.getByText('إعدادات المؤسسة')).toBeInTheDocument();
    expect(screen.getByText('أحمد بلقاسم')).toBeInTheDocument();
    expect(screen.getByText('كريم زواوي')).toBeInTheDocument();
    expect(screen.getByText('مدير المؤسسة')).toBeInTheDocument();
    expect(screen.getByText('مستشار رئيسي للتربية')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'نسخ من السنة الماضية' })).toBeDisabled();
  });

  it('opens staff modal with Odoo inputs', async () => {
    const user = userEvent.setup();
    render(<EstablishmentSettingsPage />);

    await waitFor(() => {
      expect(screen.getByText('أحمد بلقاسم')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /\+ إضافة موظف/i }));

    expect(screen.getByText('إضافة موظف إلى الطاقم')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('محمد بلقاسم')).toBeInTheDocument();
  });

  it('triggers staff archival with confirmation dialog', async () => {
    const user = userEvent.setup();
    render(<EstablishmentSettingsPage />);

    await waitFor(() => {
      expect(screen.getByText('أحمد بلقاسم')).toBeInTheDocument();
    });

    const archiveButtons = screen.getAllByRole('button', { name: 'أرشفة' });
    await user.click(archiveButtons[0]!);

    expect(screen.getByText('هل أنت متأكد من أرشفة هذا الموظف؟')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'تأكيد' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/staff/1/archive', expect.anything());
    });
  });
});
