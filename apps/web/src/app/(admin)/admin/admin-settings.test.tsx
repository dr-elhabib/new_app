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
      if (url === '/admin/diagnosis-categories') return [{ id: 1, nameAr: 'صعوبات تعلم', description: null }];
      if (url === '/admin/support-students') return [{ id: 101, nameAr: 'سند التلميذ في طور الإنجاز' }];
      if (url === '/admin/support-counselors') return [{ id: 201, nameAr: 'سند المستشار في طور الإنجاز' }];
      if (url === '/admin/required-procedures') return [{ id: 301, nameAr: 'إجراء توعوي' }];
      if (url === '/admin/direction-sheds') return [{ id: 401, nameAr: 'توجيه إرشادي' }];
      return {};
    });
  });

  it('renders OdooBreadcrumb, OdooSettingsPage, and diagnoses cards', async () => {
    render(<AdminDiagnosesPage />);

    // Breadcrumb
    expect(await screen.findByText('دليل التشخيصات والدعامات')).toBeInTheDocument();

    // Diagnoses item rendered (title & description, no category)
    expect(await screen.findByText('صعوبة استيعاب الرياضيات')).toBeInTheDocument();
    expect(screen.getByText('تدني مستمر في التحصيل الرياضي')).toBeInTheDocument();
  });

  it('opens OdooConfirmDialog when archiving diagnosis', async () => {
    const user = userEvent.setup();
    render(<AdminDiagnosesPage />);

    await screen.findByText('صعوبة استيعاب الرياضيات');

    const moreActionsBtn = screen.getByRole('button', { name: 'خيارات إضافية' });
    await user.click(moreActionsBtn);
    const archiveItem = await screen.findByRole('menuitem', { name: 'أرشفة' });
    await user.click(archiveItem);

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

  it('renders SearchSelection inputs for the 4 resource linking sections in diagnosis modal', async () => {
    const user = userEvent.setup();
    render(<AdminDiagnosesPage />);

    await screen.findByText('صعوبة استيعاب الرياضيات');

    // Click to create/add new diagnosis
    const newBtn = screen.getByRole('button', { name: /تشخيص رسمي جديد/ });
    await user.click(newBtn);

    // Switch to linked resources tab in modal
    await user.click(await screen.findByRole('tab', { name: /الموارد الملحقة/ }));

    // Verify modal headers for the 4 resource sections
    expect(await screen.findByText('دعامات التلميذ')).toBeInTheDocument();
    expect(screen.getByText('دعامات المستشار')).toBeInTheDocument();
    expect(screen.getByText('الإجراءات المطلوبة')).toBeInTheDocument();
    expect(screen.getAllByText('التوجيهات')[0]).toBeInTheDocument();

    // Verify SearchSelection placeholders
    expect(screen.getByText('ابحث واختر من دعامات التلميذ...')).toBeInTheDocument();
    expect(screen.getByText('ابحث واختر من دعامات المستشار...')).toBeInTheDocument();
    expect(screen.getByText('ابحث واختر من الإجراءات المطلوبة...')).toBeInTheDocument();
    expect(screen.getByText('ابحث واختر من التوجيهات...')).toBeInTheDocument();

    // Open student supports combobox and select an option
    const studentCombobox = screen.getByText('ابحث واختر من دعامات التلميذ...').closest('[role="combobox"]')!;
    await user.click(studentCombobox);
    const option = await screen.findByRole('option', { name: /سند التلميذ في طور الإنجاز/ });
    await user.click(option);

    // Selected item appears as tag
    expect(screen.getAllByText('سند التلميذ في طور الإنجاز').length).toBeGreaterThanOrEqual(1);
  });
});
