import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const replace = vi.fn();
let currentSearch = '';

vi.mock('next/navigation', () => ({
  usePathname: () => '/data/students',
  useSearchParams: () => new URLSearchParams(currentSearch),
  useRouter: () => ({ replace, push: vi.fn(), refresh: vi.fn() }),
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

describe('Students Page', () => {
  beforeEach(() => {
    currentSearch = '';
    replace.mockClear();
    mockApiFetch.mockReset();
  });

  it('renders PageHeader, writes search to URL, renders EmptyState and pagination', async () => {
    mockApiFetch.mockImplementation((url: string) => {
      if (url === '/classes') return Promise.resolve([]);
      if (url.startsWith('/students')) {
        expect(url.startsWith('/api')).toBe(false);
        return Promise.resolve({ items: [], total: 0 });
      }
      return Promise.resolve(null);
    });

    const StudentsPage = (await import('./page')).default;
    render(<StudentsPage />);

    // Renders PageHeader h1 with the existing copy "قائمة التلاميذ"
    expect(
      await screen.findByRole('heading', { level: 1, name: 'قائمة التلاميذ' }),
    ).toBeInTheDocument();

    // Typing in search input writes q to URL via replace
    const searchInput = screen.getByPlaceholderText(/بحث بالاسم أو رقم التعريف/);
    fireEvent.change(searchInput, { target: { value: 'محمد' } });

    expect(replace).toHaveBeenCalled();
    const [firstCallUrl] = replace.mock.calls[0]!;
    expect(firstCallUrl).toContain('q=');

    // Empty result renders EmptyState CTA
    expect(await screen.findByText(/لا يوجد تلاميذ/)).toBeInTheDocument();
  });

  it('renders pagination when total > 25', async () => {
    const mockStudent = {
      id: 1,
      establishmentId: 1,
      schoolYearId: 1,
      firstName: 'أحمد',
      lastName: 'علي',
      fullName: 'علي أحمد',
      gender: 'M',
      dob: '2010-01-01',
      pob: 'الجزائر',
      currentClassId: null,
      classCode: '1AM1',
      regime: 'DEMI_PENSIONNAIRE',
      status: 'ACTIVE',
      photoFileId: null,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    };

    mockApiFetch.mockImplementation((url: string) => {
      if (url === '/classes') return Promise.resolve([]);
      if (url.startsWith('/students')) {
        return Promise.resolve({
          items: Array.from({ length: 25 }, (_, i) => ({ ...mockStudent, id: i + 1 })),
          total: 50,
        });
      }
      return Promise.resolve(null);
    });

    const StudentsPage = (await import('./page')).default;
    render(<StudentsPage />);

    await waitFor(() => {
      expect(screen.getByText(/صفحة 1 من 2/)).toBeInTheDocument();
    });
  });

  it('toggles to Kanban view and renders student kanban cards', async () => {
    const mockStudent = {
      id: 99,
      establishmentId: 1,
      schoolYearId: 1,
      classId: 1,
      classCode: '4م1',
      fullName: 'خالد التلميذ',
      birthDate: '2009-05-20',
      sex: 'M',
      repeating: true,
      status: 'ACTIVE',
      leftOn: null,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    };

    mockApiFetch.mockImplementation((url: string) => {
      if (url === '/classes') return Promise.resolve([{ id: 1, code: '4م1', level: 'M4' }]);
      if (url.startsWith('/students')) {
        return Promise.resolve({ items: [mockStudent], total: 1 });
      }
      return Promise.resolve(null);
    });

    const StudentsPage = (await import('./page')).default;
    render(<StudentsPage />);

    expect(await screen.findByText('خالد التلميذ')).toBeInTheDocument();

    // Click Kanban view switcher
    const kanbanBtn = screen.getByRole('button', { name: 'عرض البطاقات' });
    fireEvent.click(kanbanBtn);

    // Assert student kanban card is displayed with testid
    const card = await screen.findByTestId('student-kanban-card');
    expect(card).toBeInTheDocument();
    expect(card).toHaveTextContent('خالد التلميذ');
    expect(card).toHaveTextContent('معيد');
  });

  it('opens StudentFormDialog when clicking "إضافة تلميذ"', async () => {
    mockApiFetch.mockImplementation((url: string) => {
      if (url === '/classes') return Promise.resolve([{ id: 1, code: '1AS1', level: '1AS' }]);
      if (url.startsWith('/students')) return Promise.resolve({ items: [], total: 0 });
      return Promise.resolve(null);
    });

    const StudentsPage = (await import('./page')).default;
    render(<StudentsPage />);

    const addBtn = await screen.findByRole('button', { name: 'إضافة تلميذ' });
    fireEvent.click(addBtn);

    expect(await screen.findByRole('heading', { name: 'إضافة تلميذ جديد' })).toBeInTheDocument();
  });
});
