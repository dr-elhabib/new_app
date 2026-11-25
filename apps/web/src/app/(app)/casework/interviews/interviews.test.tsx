import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InterviewView } from '@oriachad/shared';
import { InterviewKanban } from '@/components/odoo/InterviewKanban';
import InterviewsListPage from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/casework/interviews',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
}));

const apiFetchMock = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
  ApiClientError: class extends Error {},
}));

vi.mock('@/lib/session', () => ({
  getSelectedYearId: () => 2,
  useSession: () => ({ session: { currentYearId: 1 } }),
}));

describe('InterviewsListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiFetchMock.mockImplementation(async (url: string) => {
      if (url === '/school-years') {
        return [
          {
            id: 2,
            label: '2027/2028',
            startsOn: '2027-09-01',
            endsOn: '2028-06-30',
            status: 'PUBLISHED',
          },
          {
            id: 1,
            label: '2026/2027',
            startsOn: '2026-09-01',
            endsOn: '2027-06-30',
            status: 'PUBLISHED',
          },
        ];
      }
      if (url.startsWith('/interviews')) {
        return {
          items: [
            {
              id: 10,
              number: 3,
              kind: 'INDIVIDUAL',
              status: 'SCHEDULED',
              scheduledAt: '2027-10-15T10:00:00.000Z',
              notes: 'متابعة التلميذ',
              student: { id: 1, fullName: 'أمين بن يحيى', classCode: '1ع1' },
            },
          ],
          total: 1,
        };
      }
      if (url.startsWith('/groups') || url.startsWith('/follow-ups')) {
        return { items: [], total: 0 };
      }
      return [];
    });
  });

  it('derives nextFormattedNum and fallback row number from the active school year', async () => {
    const user = userEvent.setup();
    render(<InterviewsListPage />);

    // Row without formattedNumber uses active year 2027/2028
    expect(await screen.findByText('2027/2028-003')).toBeInTheDocument();

    // Opening the create modal shows nextFormattedNum for 2027/2028 (003 -> 004)
    await user.click(screen.getByRole('button', { name: /مقابلة جديدة/ }));
    await waitFor(() => {
      expect(screen.getByText('2027/2028-004')).toBeInTheDocument();
    });
  });

  it('renders IN_PROGRESS column, withParent badge, and quick Start action on Kanban', async () => {
    const user = userEvent.setup();
    const onStart = vi.fn();
    const items = [
      {
        id: 1,
        number: 1,
        kind: 'INDIVIDUAL',
        withParent: true,
        status: 'SCHEDULED',
        student: { id: 1, fullName: 'تلميذ 1', normalizedName: 't1' },
        createdAt: '2027-10-15T10:00:00.000Z',
        updatedAt: '2027-10-15T10:00:00.000Z',
      },
      {
        id: 2,
        number: 2,
        kind: 'INDIVIDUAL',
        withParent: false,
        status: 'IN_PROGRESS',
        student: { id: 2, fullName: 'تلميذ 2', normalizedName: 't2' },
        createdAt: '2027-10-15T10:00:00.000Z',
        updatedAt: '2027-10-15T10:00:00.000Z',
      },
    ] as unknown as InterviewView[];

    render(<InterviewKanban items={items} onStart={onStart} />);

    expect(screen.getByText('جارية الآن')).toBeInTheDocument();
    expect(screen.getByText('تلميذ 2')).toBeInTheDocument();
    expect(screen.getByText('مع الولي')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /بدء/ }));
    expect(onStart).toHaveBeenCalledWith(1);
  });
});
