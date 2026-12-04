import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { AdviserSpecialtiesSaveResult, AdviserSpecialtiesView, ClassRow } from '@oriachad/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const replace = vi.fn();
let currentSearch = '';

vi.mock('next/navigation', () => ({
  usePathname: () => '/data/classes',
  useSearchParams: () => new URLSearchParams(currentSearch),
  useRouter: () => ({ replace, push: vi.fn(), refresh: vi.fn() }),
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

vi.mock('@/components/ui/use-toast', () => ({
  toast: vi.fn(),
}));

function classRow(overrides: Partial<ClassRow> & Pick<ClassRow, 'id' | 'code'>): ClassRow {
  return {
    level: '1AM',
    stream: null,
    levelId: 6,
    levelNameAr: 'أولى متوسط',
    streamId: null,
    streamNameAr: null,
    specialtyId: null,
    specialtyNameAr: null,
    pendingSpecialty: null,
    headcount: 30,
    boys: 15,
    girls: 15,
    repeaters: 2,
    ...overrides,
  };
}

const mockClass = classRow({ id: 1, code: '1AM1' });

describe('Classes Page', () => {
  beforeEach(() => {
    currentSearch = '';
    replace.mockClear();
    mockApiFetch.mockReset();
  });

  it('renders PageHeader, shared table, filters via URL, and EmptyState on empty', async () => {
    mockApiFetch.mockResolvedValue([mockClass]);

    const ClassesPage = (await import('./page')).default;
    render(<ClassesPage />);

    // PageHeader h1 with the existing copy "الأقسام التربوية"
    expect(
      await screen.findByRole('heading', { level: 1, name: 'الأقسام التربوية' }),
    ).toBeInTheDocument();

    // The row renders through the shared table
    expect(await screen.findByText('أولى متوسط 1')).toBeInTheDocument();

    // The search box filters via the URL
    const searchInput = screen.getByPlaceholderText(/بحث بالرمز أو المستوى/);
    fireEvent.change(searchInput, { target: { value: '1AM' } });

    expect(replace).toHaveBeenCalled();
    const [firstCallUrl] = replace.mock.calls[0]!;
    expect(firstCallUrl).toContain('q=');

    // Empty response renders EmptyState
    mockApiFetch.mockResolvedValue([]);
    render(<ClassesPage />);
    expect(await screen.findByText(/لا توجد أقسام مسجلة/)).toBeInTheDocument();
  });

  it('counts classes without a specialty and adds a pending specialty to the offer', async () => {
    const rows: ClassRow[] = [
      mockClass,
      classRow({ id: 2, code: '2AS-TM1', level: '2AS', stream: 'TM' }),
      classRow({
        id: 3,
        code: '2AS-TM2',
        level: '2AS',
        stream: 'TM',
        pendingSpecialty: { id: 1, nameAr: 'هندسة مدنية' },
      }),
      classRow({ id: 4, code: '3AS-LE1', level: '3AS', stream: 'LE' }),
      classRow({
        id: 5,
        code: '2AS-TM3',
        level: '2AS',
        stream: 'TM',
        specialtyId: 2,
        specialtyNameAr: 'هندسة كهربائية',
      }),
    ];
    const offer: AdviserSpecialtiesView = { offered: [2] };
    const saved: AdviserSpecialtiesSaveResult = { offered: [2, 1], filledClasses: 1 };
    mockApiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.startsWith('/classes')) return rows;
      if (url === '/profile/specialties' && init?.method === 'PUT') return saved;
      if (url === '/profile/specialties') return offer;
      return [];
    });

    const ClassesPage = (await import('./page')).default;
    render(<ClassesPage />);

    expect(await screen.findByText('3 أقسام بلا تخصص')).toBeInTheDocument();
    expect(
      screen.getByText(
        'التخصص «هندسة مدنية» (القسم 2AS-TM2) غير موجود في التخصصات المتوفرة في المؤسسة، يجب إضافته',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('هندسة كهربائية')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'إضافة التخصص' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/profile/specialties', {
        method: 'PUT',
        body: JSON.stringify({ specialtyIds: [2, 1] }),
      });
    });
  });
});
