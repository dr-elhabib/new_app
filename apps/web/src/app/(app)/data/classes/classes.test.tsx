import { fireEvent, render, screen } from '@testing-library/react';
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

const mockClass = {
  id: 1,
  establishmentId: 1,
  schoolYearId: 1,
  code: '1AM1',
  level: '1AM',
  stream: null,
  levelId: 6,
  levelNameAr: 'أولى متوسط',
  specialtyId: null,
  specialtyNameAr: null,
  headcount: 30,
  boys: 15,
  girls: 15,
  repeaters: 2,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
};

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
});
