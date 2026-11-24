import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const replaceMock = vi.fn();
let searchParamsString = '';

vi.mock('next/navigation', () => ({
  usePathname: () => '/casework/follow-ups',
  useSearchParams: () => new URLSearchParams(searchParamsString),
  useRouter: () => ({ replace: replaceMock, push: vi.fn(), refresh: vi.fn() }),
}));

const apiFetchMock = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
  ApiClientError: class extends Error {},
}));

const mockRows = [
  {
    id: 1,
    number: 1,
    studentId: 10,
    studentName: 'أمين بن يحيى',
    titleAr: 'المتابعة رقم 1',
    status: 'OPEN',
    openedOn: '2024-10-01',
    closedOn: null,
    lastActivityOn: '2024-11-10',
    stale: false,
  },
  {
    id: 2,
    number: 2,
    studentId: 20,
    studentName: 'سارة مرابط',
    titleAr: 'المتابعة رقم 2',
    status: 'OPEN',
    openedOn: '2024-09-15',
    closedOn: null,
    lastActivityOn: '2024-09-20',
    stale: true,
  },
];

describe('FollowUpsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    searchParamsString = '';
    // Shaped like the real `GET /follow-ups` response: `{ items, total, stats }`.
    apiFetchMock.mockResolvedValue({
      items: mockRows,
      total: mockRows.length,
      stats: { total: mockRows.length, closed: 0 },
    });
  });

  it('renders ControlPanel and toggles between Kanban Pipeline and List view', async () => {
    const { default: FollowUpsPage } = await import('./page');
    render(<FollowUpsPage />);

    // Breadcrumb and Header
    expect(await screen.findByRole('heading', { name: 'المتابعات' })).toBeInTheDocument();

    // Default view shows Kanban Pipeline
    expect(await screen.findByText('متابعات نشطة')).toBeInTheDocument();
    expect(screen.getByText('متوقفة / بحاجة تدخل')).toBeInTheDocument();

    // Toggle to list view
    const listViewBtn = screen.getByRole('button', { name: 'عرض الجدول' });
    fireEvent.click(listViewBtn);

    // List elements should be visible
    expect(screen.getByText('المتابعة رقم 1')).toBeInTheDocument();
  });
});
