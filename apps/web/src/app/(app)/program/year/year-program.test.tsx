import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProgramItemView, TechnicalCardRow } from '@oriachad/shared';
import YearProgramPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/program/year',
  useSearchParams: () => new URLSearchParams(''),
}));

vi.mock('@/lib/session', () => ({
  useSession: () => ({ session: { currentYearId: 1 } }),
  getSelectedYearId: () => 1,
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const mockYearItems: ProgramItemView[] = [];
const mockCards: TechnicalCardRow[] = [
  {
    id: 11,
    titleAr: 'بطاقة متابعة التلاميذ',
    category: 'ORIENTATION',
    origin: 'REFERENCE',
    isModified: false,
    updateAvailable: false,
    stepsCount: 2,
  },
  {
    id: 12,
    titleAr: 'بطاقة إعلامية',
    category: 'OTHER',
    origin: 'OWN',
    isModified: false,
    updateAvailable: false,
    stepsCount: 1,
  },
];

describe('Year Program Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/school-years') {
        return [{ id: 1, startsOn: '2025-09-01', endsOn: '2026-06-30', label: '2025/2026' }];
      }
      if (url.startsWith('/school-years/1/calendar')) return { terms: [], holidays: [] };
      if (url === '/program/year') return mockYearItems;
      if (url === '/cards') return mockCards;
      if (url === '/program/year/build') return { created: 1, skipped: 0 };
      return [];
    });
  });

  it('opens BuildProgramModal on بناء من البطاقات and submits selected cardIds', async () => {
    const user = userEvent.setup();
    render(<YearProgramPage />);

    const buildBtn = await screen.findByRole('button', { name: 'بناء من البطاقات' });
    await user.click(buildBtn);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(await screen.findByText('بطاقة متابعة التلاميذ')).toBeInTheDocument();

    await user.click(screen.getByText('بطاقة متابعة التلاميذ'));
    await user.click(screen.getByRole('button', { name: 'حفظ التغييرات' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/program/year/build',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ cardIds: [11], removeCardIds: [] }),
        }),
      );
    });
  });

  it('allows unchecking an existing PLANNED card to remove it from the year program', async () => {
    const user = userEvent.setup();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/school-years') {
        return [{ id: 1, startsOn: '2025-09-01', endsOn: '2026-06-30', label: '2025/2026' }];
      }
      if (url.startsWith('/school-years/1/calendar')) return { terms: [], holidays: [] };
      if (url === '/program/year') {
        return [
          {
            id: 99,
            technicalCardId: 11,
            categoryCode: 'ORIENTATION',
            titleAr: 'بطاقة متابعة التلاميذ',
            classIds: [],
            plannedStart: '2025-09-01',
            plannedEnd: '2025-09-07',
            status: 'PLANNED',
            statusReason: null,
            startedAt: null,
            doneAt: null,
            overdue: false,
            isPermanent: false,
            progress: { done: 0, total: 2 },
          },
        ] satisfies ProgramItemView[];
      }
      if (url === '/cards') return mockCards;
      if (url === '/program/year/build') return { created: 0, skipped: 0, removed: 1 };
      return [];
    });

    render(<YearProgramPage />);
    await user.click(await screen.findByRole('button', { name: 'بناء من البطاقات' }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    const checkbox = await screen.findByRole('checkbox', { name: /بطاقة متابعة التلاميذ/ });
    expect(checkbox).toBeChecked();
    await user.click(checkbox);
    await user.click(screen.getByRole('button', { name: 'حفظ التغييرات' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/program/year/build',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ cardIds: [], removeCardIds: [11] }),
        }),
      );
    });
  });

  it('removes a PLANNED item directly from the YearListView action column', async () => {
    const user = userEvent.setup();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/school-years') {
        return [{ id: 1, startsOn: '2025-09-01', endsOn: '2026-06-30', label: '2025/2026' }];
      }
      if (url.startsWith('/school-years/1/calendar')) return { terms: [], holidays: [] };
      if (url === '/program/year') {
        return [
          {
            id: 99,
            technicalCardId: 11,
            categoryCode: 'ORIENTATION',
            titleAr: 'بطاقة متابعة التلاميذ',
            classIds: [],
            plannedStart: '2025-09-01',
            plannedEnd: '2025-09-07',
            status: 'PLANNED',
            statusReason: null,
            startedAt: null,
            doneAt: null,
            overdue: false,
            isPermanent: false,
            progress: { done: 0, total: 2 },
          },
        ] satisfies ProgramItemView[];
      }
      return {};
    });

    render(<YearProgramPage />);
    await user.click(await screen.findByRole('tab', { name: 'القائمة' }));

    expect(await screen.findByRole('link', { name: 'عرض' })).toHaveAttribute(
      'href',
      '/program/tasks/99',
    );
    await user.click(screen.getByRole('button', { name: 'خيارات إضافية' }));
    await user.click(await screen.findByRole('menuitem', { name: 'إزالة من البرنامج السنوي' }));
    await user.click(await screen.findByRole('button', { name: 'نعم، إزالة' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/program/year/items/99',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });
  });
});
