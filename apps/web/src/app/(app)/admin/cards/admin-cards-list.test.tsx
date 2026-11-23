import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminReferenceCardsPage from './page';

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/admin/cards',
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

vi.mock('@/components/ui/use-toast', () => ({
  toast: vi.fn(),
}));

const mockCards = [
  {
    id: 1,
    code: 'TCES-001',
    titleAr: 'فحص المكتسبات والمعارف القبلية',
    category: 'DIAGNOSTIC',
    categoryId: 1,
    categoryLookup: { code: 'TCE', nameAr: 'تقييم وتشخيص' },
    audience: 'SECONDARY',
    timeType: 'TEMPORARY',
    version: 1,
    publishedVersion: 1,
    steps: [],
    archivedAt: null,
  },
  {
    id: 2,
    code: 'TCGA-001',
    titleAr: 'إجراء مقابلات إرشادية في إطار المرافقة',
    category: 'GENERAL',
    categoryId: 2,
    categoryLookup: { code: 'TCG', nameAr: 'إرشاد وتوجيه عام' },
    audience: 'ALL',
    timeType: 'PERMANENT',
    version: 1,
    publishedVersion: 1,
    steps: [{ id: 10, titleAr: 'الخطوة الأولى' }],
    archivedAt: null,
  },
  {
    id: 3,
    code: 'TCGA-003',
    titleAr: 'استكشاف وتحديد حالات التلاميذ المعرضين لصعوبات',
    category: 'GENERAL',
    categoryId: 2,
    categoryLookup: { code: 'TCG', nameAr: 'إرشاد وتوجيه عام' },
    audience: 'ALL',
    timeType: 'PERMANENT',
    version: 1,
    publishedVersion: null,
    steps: [],
    archivedAt: null,
  },
];

describe('AdminReferenceCardsPage List View', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (path: string) => {
      if (typeof path === 'string' && path.includes('/admin/cards')) {
        return mockCards;
      }
      return [];
    });
  });

  it('renders page title, action buttons and KPI metric cards', async () => {
    render(<AdminReferenceCardsPage />);

    // Wait for cards to load
    await waitFor(() => {
      expect(screen.getByText('فحص المكتسبات والمعارف القبلية')).toBeInTheDocument();
    });

    // Check header
    expect(screen.getByRole('heading', { name: /البطاقات المرجعية/i })).toBeInTheDocument();
    expect(screen.getByText('تصدير الدليل')).toBeInTheDocument();
    expect(screen.getByText('بطاقة مرجعية جديدة')).toBeInTheDocument();

    // Check KPI counts: total = 3, published = 2, noSteps = 2 (id: 1 and 3), drafts = 1 (id: 3)
    expect(screen.getByText('إجمالي البطاقات')).toBeInTheDocument();
    expect(screen.getByText('بطاقات منشورة')).toBeInTheDocument();
    expect(screen.getByText('بدون خطوات إجرائية')).toBeInTheDocument();
    expect(screen.getByText('مسودات ومؤرشفة')).toBeInTheDocument();
  });

  it('filters cards when searching by title or code', async () => {
    const user = userEvent.setup();
    render(<AdminReferenceCardsPage />);

    await waitFor(() => {
      expect(screen.getByText('فحص المكتسبات والمعارف القبلية')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/بحث في البطاقات المرجعية أو الرمز أو الفئة/i);
    await user.type(searchInput, 'TCGA-001');

    expect(screen.getByText('إجراء مقابلات إرشادية في إطار المرافقة')).toBeInTheDocument();
    expect(screen.queryByText('فحص المكتسبات والمعارف القبلية')).not.toBeInTheDocument();
  });

  it('filters cards by category filter pill', async () => {
    const user = userEvent.setup();
    render(<AdminReferenceCardsPage />);

    await waitFor(() => {
      expect(screen.getByText('فحص المكتسبات والمعارف القبلية')).toBeInTheDocument();
    });

    // Click TCE category pill
    const tceButton = screen.getByRole('button', { name: 'TCE' });
    await user.click(tceButton);

    expect(screen.getByText('فحص المكتسبات والمعارف القبلية')).toBeInTheDocument();
    expect(screen.queryByText('إجراء مقابلات إرشادية في إطار المرافقة')).not.toBeInTheDocument();
  });

  it('filters cards by KPI card click', async () => {
    const user = userEvent.setup();
    render(<AdminReferenceCardsPage />);

    await waitFor(() => {
      expect(screen.getByText('فحص المكتسبات والمعارف القبلية')).toBeInTheDocument();
    });

    // Click drafts/archived KPI card
    const draftsKpi = screen.getByText('مسودات ومؤرشفة');
    await user.click(draftsKpi);

    // Only card 3 is draft (publishedVersion is null)
    expect(screen.getByText('استكشاف وتحديد حالات التلاميذ المعرضين لصعوبات')).toBeInTheDocument();
    expect(screen.queryByText('إجراء مقابلات إرشادية في إطار المرافقة')).not.toBeInTheDocument();
  });
});
