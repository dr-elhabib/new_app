import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CaseworkCataloguePage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/casework/catalogue',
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
    titleAr: 'عسر القراءة',
    categoryAr: 'صعوبات التعلم',
    descriptionAr: 'صعوبة خاصة في القراءة',
    version: 1,
    supports: [],
    legalProcedures: [],
    directions: [],
    supportStudents: [
      { id: 10, nameAr: 'بطاقة القراءة للتلميذ', url: 'https://example.com/read.pdf' },
    ],
    supportCounselors: [
      { id: 11, nameAr: 'دليل المستشار التشخيصي' },
    ],
    requiredProcedures: [
      { id: 12, nameAr: 'إشعار الولي الأولي' },
    ],
    directionSheds: [
      { id: 13, nameAr: 'فحص الأرطفونيا' },
    ],
  },
];

describe('Casework Catalogue Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url.startsWith('/diagnoses')) return mockDiagnoses;
      return {};
    });
  });

  it('renders catalogue and displays resources inside diagnosis detail modal', async () => {
    const user = userEvent.setup();
    render(<CaseworkCataloguePage />);

    expect(await screen.findByText('عسر القراءة')).toBeInTheDocument();

    // Click diagnosis card to open detail modal
    await user.click(screen.getByText('عسر القراءة'));

    // Verify modal contains resources sections
    expect(screen.getByText(/دعامات التلميذ/)).toBeInTheDocument();
    expect(screen.getByText('بطاقة القراءة للتلميذ')).toBeInTheDocument();
    expect(screen.getByText('معاينة الوثيقة')).toBeInTheDocument();

    expect(screen.getByText(/دعامات المستشار/)).toBeInTheDocument();
    expect(screen.getByText('دليل المستشار التشخيصي')).toBeInTheDocument();

    expect(screen.getByText(/الإجراءات المطلوبة/)).toBeInTheDocument();
    expect(screen.getByText('إشعار الولي الأولي')).toBeInTheDocument();

    expect(screen.getByText(/التوجيهات/)).toBeInTheDocument();
    expect(screen.getByText('فحص الأرطفونيا')).toBeInTheDocument();
  });
});
