import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminDiagnosisResourcesPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/admin/diagnosis-resources',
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

const mockSupportStudents = [
  { id: 1, nameAr: 'بطاقة التنظيم الذاتي للتلميذ', url: 'https://example.com/card.pdf' },
];
const mockSupportCounselors = [
  { id: 2, nameAr: 'دليل المقابلة التشخيصية الأولية' },
];
const mockRequiredProcedures = [
  { id: 3, nameAr: 'إشعار ولي الأمر بتقرير أولي' },
];
const mockDirectionSheds = [
  { id: 4, nameAr: 'فحص الأرطفونيا (تقويم النطق)' },
];
const mockDiagnosisCategories = [
  { id: 5, nameAr: 'صعوبات التعلم', description: 'فئة صعوبات التعلم' },
];

describe('Admin Diagnosis Resources Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/admin/support-students') return mockSupportStudents;
      if (url === '/admin/support-counselors') return mockSupportCounselors;
      if (url === '/admin/required-procedures') return mockRequiredProcedures;
      if (url === '/admin/direction-sheds') return mockDirectionSheds;
      if (url === '/admin/diagnosis-categories') return mockDiagnosisCategories;
      if (url.includes('/archive')) return { success: true };
      return {};
    });
  });

  it('renders breadcrumb, tabs, and lists resources', async () => {
    render(<AdminDiagnosisResourcesPage />);

    expect(await screen.findByRole('heading', { name: 'موارد التشخيص والدعم' })).toBeInTheDocument();
    expect(screen.getAllByText(/دعامات التلميذ/)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/دعامات المستشار/)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/الإجراءات المطلوبة/)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/التوجيهات/)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/فئات التشخيص/)[0]).toBeInTheDocument();

    expect(await screen.findByText('بطاقة التنظيم الذاتي للتلميذ')).toBeInTheDocument();
  });

  it('opens OdooConfirmDialog and archives resource', async () => {
    const user = userEvent.setup();
    render(<AdminDiagnosisResourcesPage />);

    await screen.findByText('بطاقة التنظيم الذاتي للتلميذ');
    const moreBtn = screen.getAllByRole('button', { name: 'خيارات إضافية' })[0];
    expect(moreBtn).toBeDefined();
    await user.click(moreBtn!);

    const archiveBtn = await screen.findByText('أرشفة');
    await user.click(archiveBtn);

    expect(screen.getByText('هل أنت متأكد من رغبتك في أرشفة هذا المورد؟')).toBeInTheDocument();
    const confirmBtn = screen.getByRole('button', { name: 'تأكيد الأرشفة' });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/admin/support-students/1/archive',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
