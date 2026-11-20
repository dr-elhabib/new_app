import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminDiagnosesPage from './diagnoses/page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/admin/diagnoses',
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

const mockDiagnoses = [
  {
    id: 1,
    titleAr: 'صعوبة استيعاب الرياضيات',
    categoryAr: 'صعوبات تعلم',
    descriptionAr: 'تدني مستمر في التحصيل الرياضي',
    supports: [
      { key: 'sup-1', titleAr: 'دروس تقوية مسائية', bodyAr: 'ساعتان أسبوعياً', origin: 'OFFICIAL' },
    ],
    legalProcedures: [],
    directions: [],
    version: 1,
    isArchived: false,
  },
];

describe('Admin Diagnoses & Settings Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url.startsWith('/admin/diagnoses')) return mockDiagnoses;
      if (url.startsWith('/admin/supports/suggestions')) return [];
      if (url.includes('/archive')) return { success: true };
      return {};
    });
  });

  it('renders OdooBreadcrumb, OdooSettingsPage, and diagnoses cards', async () => {
    render(<AdminDiagnosesPage />);

    // Breadcrumb
    expect(await screen.findByText('دليل التشخيصات والدعامات')).toBeInTheDocument();

    // Diagnoses item rendered
    expect(await screen.findByText('صعوبة استيعاب الرياضيات')).toBeInTheDocument();
    expect(screen.getByText('صعوبات تعلم')).toBeInTheDocument();
  });

  it('opens OdooConfirmDialog when archiving diagnosis', async () => {
    const user = userEvent.setup();
    render(<AdminDiagnosesPage />);

    await screen.findByText('صعوبة استيعاب الرياضيات');

    const archiveBtn = screen.getByRole('button', { name: 'أرشفة' });
    await user.click(archiveBtn);

    // OdooConfirmDialog opens
    expect(
      screen.getByText('هل أنت متأكد من رغبتك في أرشفة هذا التشخيص الرسمي؟'),
    ).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: 'تأكيد الأرشفة' });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/admin/diagnoses/1/archive',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
