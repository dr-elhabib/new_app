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

vi.mock('@/lib/session', () => ({
  useSession: () => ({
    session: {
      user: { id: 1, name: 'مدير المؤسسة' },
      subscription: {
        plan: 'ANNUAL',
        state: 'ACTIVE',
        endsOn: '2027-06-30',
        daysLeft: 220,
      },
    },
  }),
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
    role: 'DIRECTOR',
    fullName: 'أحمد بلقاسم',
    phone: '0661234567',
    email: 'ahmed@lycee-bitat.dz',
  },
  {
    id: 2,
    role: 'SUPERVISOR_GENERAL',
    fullName: 'كريم زواوي',
    phone: '0551234567',
    email: 'karim@lycee-bitat.dz',
  },
];

describe('User Profile & Establishment Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/profile') return mockProfile;
      if (url === '/staff') return mockStaff;
      if (url.includes('/archive')) return { success: true };
      return {};
    });
  });

  it('renders ControlPanel, OdooSheet, OdooAvatar, and OdooListView', async () => {
    render(<ProfilePage />);

    // Wait for data to load
    await waitFor(() => {
      expect(screen.getByText('ثانوية الشهيد رابح بيطاط')).toBeInTheDocument();
    });

    // ControlPanel breadcrumbs
    expect(screen.getByText('الملف الشخصي وإعدادات المؤسسة')).toBeInTheDocument();

    // Staff items in OdooListView
    expect(screen.getByText('أحمد بلقاسم')).toBeInTheDocument();
    expect(screen.getByText('كريم زواوي')).toBeInTheDocument();
    expect(screen.getByText('مدير المؤسسة')).toBeInTheDocument();
    expect(screen.getByText('مستشار رئيسي للتربية')).toBeInTheDocument();
  });

  it('opens staff modal and modernizes staff form with Odoo inputs', async () => {
    const user = userEvent.setup();
    render(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByText('أحمد بلقاسم')).toBeInTheDocument();
    });

    const addBtn = screen.getByRole('button', { name: /\+ إضافة موظف/i });
    await user.click(addBtn);

    expect(screen.getByText('إضافة موظف إلى الطاقم')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('محمد بلقاسم')).toBeInTheDocument();
  });

  it('triggers staff archival with confirmation dialog', async () => {
    const user = userEvent.setup();
    render(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByText('أحمد بلقاسم')).toBeInTheDocument();
    });

    const archiveButtons = screen.getAllByRole('button', { name: 'أرشفة' });
    await user.click(archiveButtons[0]!);

    // OdooConfirmDialog should open
    expect(screen.getByText('هل أنت متأكد من أرشفة هذا الموظف؟')).toBeInTheDocument();
    const confirmBtn = screen.getByRole('button', { name: 'تأكيد' });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/staff/1/archive', expect.anything());
    });
  });
});
