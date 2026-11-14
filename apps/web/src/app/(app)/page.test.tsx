import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TodayView } from '@oriachad/shared';
import { formatDayAr } from '@/lib/dashboard-format';

const replace = vi.fn();
let searchParamsString = '';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(searchParamsString),
  useRouter: () => ({ replace, push: vi.fn(), refresh: vi.fn() }),
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const fixtureTodayView = {
  today: '2026-11-13',
  setup: {
    profile: true,
    staff: true,
    students: true,
    classes: true,
    professors: true,
    yearProgram: true,
  },
  interviewsToday: [
    {
      id: 10,
      number: 1,
      formattedNumber: 'مقابلة 1',
      status: 'SCHEDULED',
    },
  ],
  tasksThisWeek: [
    {
      id: 20,
      titleAr: 'مهمة الأسبوع',
      plannedStart: '2026-11-09',
      plannedEnd: '2026-11-15',
      progress: { done: 1, total: 2 },
    },
  ],
  overdueTasks: [
    {
      id: 30,
      titleAr: 'مهمة متأخرة عاجلة',
      plannedStart: '2026-11-01',
      plannedEnd: '2026-11-05',
      progress: { done: 0, total: 1 },
    },
  ],
  staleFollowUps: [],
  gradeProgress: {
    term: 'T1',
    percent: 40,
    locked: false,
  },
} as unknown as TodayView;

describe('Dashboard Page', () => {
  beforeEach(() => {
    searchParamsString = '';
    replace.mockClear();
    mockApiFetch.mockReset();
  });

  it('shows an aria-live="polite" loading region without literal "..."', async () => {
    mockApiFetch.mockReturnValue(new Promise(() => {})); // pending forever
    const Page = (await import('./page')).default;
    const { container } = render(<Page />);

    const loadingRegion = container.querySelector('[aria-live="polite"]');
    expect(loadingRegion).not.toBeNull();
    expect(container.textContent).not.toContain('...');
  });

  it('renders priority-driven overdue card, progressbar, empty states, and formatted dates', async () => {
    mockApiFetch.mockResolvedValue(fixtureTodayView);
    const Page = (await import('./page')).default;
    const { container } = render(<Page />);

    await waitFor(() => {
      expect(screen.getByText('مهمة متأخرة عاجلة')).toBeInTheDocument();
    });

    // formatDayAr output is rendered for data.today (no raw YYYY-MM-DD visible)
    const expectedDay = formatDayAr(fixtureTodayView.today);
    expect(screen.getByText(expectedDay)).toBeInTheDocument();
    expect(container.textContent).not.toContain('2026-11-13');

    // The overdue card has bg-destructive/10 (priority is visual) and links to the task
    const overdueLink = screen.getByRole('link', { name: /مهمة متأخرة عاجلة/ });
    expect(overdueLink).toHaveAttribute('href', '/program/tasks/30');
    const overdueCard = overdueLink.closest('section');
    expect(overdueCard?.className).toContain('bg-destructive/10');

    // The grade progress has role="progressbar" and aria-label="اكتمال النقاط", and the percent text sits in tabular-nums
    const progressBar = screen.getByRole('progressbar', { name: 'اكتمال النقاط' });
    expect(progressBar).toBeInTheDocument();
    expect(progressBar).toHaveAttribute('aria-valuenow', '40');
    const tabularPercent = progressBar.parentElement?.querySelector('.tabular-nums');
    expect(tabularPercent).not.toBeNull();
    expect(tabularPercent?.textContent).toContain('40%');

    // The stale follow-ups card shows the EmptyState with a CTA link (empty states invite)
    const staleSection = screen.getByRole('heading', { name: 'متابعات متوقفة' }).closest('section');
    expect(staleSection).not.toBeNull();
    const staleCta = staleSection!.querySelector('a[href="/casework/follow-ups"]');
    expect(staleCta).not.toBeNull();
  });

  it('updates the search param in the URL when typing in the search box', async () => {
    mockApiFetch.mockImplementation((url: string) => {
      if (url.startsWith('/dashboard/today')) {
        return Promise.resolve(fixtureTodayView);
      }
      if (url.startsWith('/students/search')) {
        return Promise.resolve([]);
      }
      return Promise.resolve(null);
    });

    const Page = (await import('./page')).default;
    render(<Page />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/الاسم أو رقم التعريف/)).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/الاسم أو رقم التعريف/);
    fireEvent.change(searchInput, { target: { value: 'سارة' } });

    expect(replace).toHaveBeenCalled();
    const [firstUrl] = replace.mock.calls[0]!;
    expect(firstUrl).toContain('q=');
  });

  it('renders ControlPanel with breadcrumbs and Odoo-styled dashboard layout', async () => {
    mockApiFetch.mockImplementation((url: string) => {
      if (url.startsWith('/dashboard/today')) return Promise.resolve(fixtureTodayView);
      return Promise.resolve([]);
    });

    const Page = (await import('./page')).default;
    const { container } = render(<Page />);

    await waitFor(() => {
      expect(container.querySelector('[data-controlpanel]')).not.toBeNull();
    });

    expect(screen.getByRole('navigation', { name: 'مسار التنقل' })).toBeInTheDocument();
  });
});
