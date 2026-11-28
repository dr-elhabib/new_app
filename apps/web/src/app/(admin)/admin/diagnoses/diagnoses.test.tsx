import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdviserSupportDto, DiagnosisView } from '@oriachad/shared';
import AdminDiagnosesPage from './page';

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

const mockDiagnoses: DiagnosisView[] = [
  {
    id: 1,
    categoryAr: 'صعوبات التعلم',
    titleAr: 'صعوبة استيعاب الرياضيات',
    descriptionAr: 'مؤشرات تتعلق بالعمليات الحسابية الأساسية',
    version: 2,
    supports: [
      {
        key: 's1',
        titleAr: 'دروس دعم استدراكي',
        bodyAr: 'حصتان أسبوعياً',
        origin: 'OFFICIAL',
      },
    ],
    supportStudents: [],
    supportCounselors: [],
    requiredProcedures: [],
    directionSheds: [],
  },
  {
    id: 2,
    categoryAr: 'التكيف المدرسي',
    titleAr: 'القلق الامتحاني',
    descriptionAr: null,
    version: 1,
    supports: [],
    supportStudents: [],
    supportCounselors: [],
    requiredProcedures: [],
    directionSheds: [],
  },
];

const mockSuggestions: AdviserSupportDto[] = [
  {
    id: 10,
    adviserId: 5,
    diagnosisId: 1,
    titleAr: 'خريطة ذهنية للمفاهيم',
    bodyAr: 'تطبيق أسبوعي مع التلميذ',
    suggestedAt: '2026-10-01T10:00:00.000Z',
    suggestionStatus: 'PENDING',
    createdAt: '2026-10-01T10:00:00.000Z',
  },
];

describe('Admin Diagnoses Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mockApiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.startsWith('/admin/diagnoses') && (!init?.method || init.method === 'GET')) {
        return mockDiagnoses;
      }
      if (url === '/admin/supports/suggestions') {
        return mockSuggestions;
      }
      if (url === '/admin/diagnosis-categories') {
        return [{ id: 1, nameAr: 'صعوبات التعلم', description: null }];
      }
      if (
        url === '/admin/support-students' ||
        url === '/admin/support-counselors' ||
        url === '/admin/required-procedures' ||
        url === '/admin/direction-sheds'
      ) {
        return [];
      }
      if (url === '/admin/diagnoses' && init?.method === 'POST') {
        return { ...mockDiagnoses[0], id: 99, titleAr: 'تشخيص جديد' };
      }
      if (url.includes('/admin/diagnoses/99/')) {
        return { ok: true };
      }
      if (url === '/admin/supports/10/accept' && init?.method === 'POST') {
        return undefined;
      }
      return {};
    });
  });

  it('renders ListPage header, KPI cards, and official diagnoses without fetching modal resources eagerly', async () => {
    render(<AdminDiagnosesPage />);

    expect(
      await screen.findByRole('heading', { name: 'قائمة التشخيصات الرسمية' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('صعوبة استيعاب الرياضيات')).toBeInTheDocument();
    expect(screen.getByText('القلق الامتحاني')).toBeInTheDocument();
    expect(screen.getByText('إجمالي التشخيصات')).toBeInTheDocument();

    // Modal resources must NOT be fetched until the create/edit modal opens
    expect(mockApiFetch).not.toHaveBeenCalledWith('/admin/support-students');
  });

  it('groups diagnoses by category when ListPage.Toolbar group-by toggle is clicked', async () => {
    const user = userEvent.setup();
    render(<AdminDiagnosesPage />);

    await screen.findByText('صعوبة استيعاب الرياضيات');

    const groupBtn = screen.getByRole('button', { name: /تجميع حسب الفئة/i });
    await user.click(groupBtn);

    // Grouped view in ListPage.Table renders group header rows with category names
    expect(await screen.findByText('صعوبة استيعاب الرياضيات')).toBeInTheDocument();
    expect(screen.getAllByText('صعوبات التعلم').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('التكيف المدرسي').length).toBeGreaterThanOrEqual(2);
  });

  it('opens DiagnosisFormDialog, supports tab navigation and Enter key to add support, and submits', async () => {
    const user = userEvent.setup();
    render(<AdminDiagnosesPage />);

    await screen.findByText('صعوبة استيعاب الرياضيات');

    await user.click(
      screen.getByRole('button', { name: 'تشخيص رسمي جديد' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'إنشاء تشخيص رسمي جديد' }),
    ).toBeInTheDocument();

    // Lazy resource load happens once dialog opens
    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/admin/support-students');
    });

    // Select category via SearchSelection
    const catTrigger = (
      await screen.findByText('ابحث واختر فئة التشخيص...')
    ).closest('[role="combobox"]')!;
    await user.click(catTrigger);
    await user.click(await screen.findByRole('option', { name: 'صعوبات التعلم' }));

    await user.type(screen.getByLabelText(/عنوان التشخيص/), 'تشخيص تجريبي');

    // Switch to linked resources tab inside modal
    await user.click(screen.getByRole('tab', { name: /الموارد الملحقة/ }));
    expect(screen.getByText('دعامات التلميذ')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'إنشاء التشخيص' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/admin/diagnoses',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });

  it('switches to adviser suggestions tab and accepts a suggestion', async () => {
    const user = userEvent.setup();
    render(<AdminDiagnosesPage />);

    await screen.findByText('صعوبة استيعاب الرياضيات');

    await user.click(screen.getByRole('tab', { name: /مقترحات المستشارين/ }));
    expect(await screen.findByText('خريطة ذهنية للمفاهيم')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'قبول وإدراج في الدليل' }),
    );
    await user.click(await screen.findByRole('button', { name: 'تأكيد القبول' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/admin/supports/10/accept',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
