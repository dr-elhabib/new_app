import type {
  DevTodoListResponse,
  DevTodoStatus,
  DevTodoSummaryView,
} from '@oriachad/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { devTodosService } from '@/services/dev-todos.service';
import AdminDevTodosPage from './page';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('@/services/dev-todos.service', () => ({
  devTodosService: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    transition: vi.fn(),
    spawnBug: vi.fn(),
    remove: vi.fn(),
    addComment: vi.fn(),
    removeComment: vi.fn(),
    addAttachment: vi.fn(),
    removeAttachment: vi.fn(),
    attachmentDownloadUrl: vi.fn(
      (id: number, attId: number, inline = false) =>
        `/api/admin/dev-todos/${id}/attachments/${attId}/download${inline ? '?inline=1' : ''}`,
    ),
  },
}));

const BASE_COUNTS: Record<DevTodoStatus, number> = {
  draft: 0,
  reported: 1,
  processing: 0,
  development: 1,
  published: 0,
};

const reportedFeature: DevTodoSummaryView = {
  id: 101,
  title: 'إضافة تصدير PDF للتقارير',
  type: 'feature',
  status: 'reported',
  priority: 'high',
  parentTodoId: null,
  childBugCount: 1,
  reportedAt: '2026-11-28T09:00:00.000Z',
  publishedAt: null,
  createdAt: '2026-11-28T08:00:00.000Z',
  updatedAt: '2026-11-28T09:00:00.000Z',
};

const developmentBug: DevTodoSummaryView = {
  id: 102,
  title: 'إصلاح محاذاة الجدول في RTL',
  type: 'bug',
  status: 'development',
  priority: 'critical',
  parentTodoId: 101,
  childBugCount: 0,
  reportedAt: '2026-11-28T10:00:00.000Z',
  publishedAt: null,
  createdAt: '2026-11-28T10:00:00.000Z',
  updatedAt: '2026-11-28T11:00:00.000Z',
};

function mockBoardResponses(items: DevTodoSummaryView[] = [reportedFeature, developmentBug]) {
  vi.mocked(devTodosService.list).mockImplementation(async (query) => {
    const filtered = query?.status ? items.filter((item) => item.status === query.status) : items;
    const response: DevTodoListResponse = {
      items: filtered,
      total: filtered.length,
      countsByStatus: BASE_COUNTS,
    };
    return response;
  });
}

describe('AdminDevTodosPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state then the 5 Arabic stage columns with items and empty indicators', async () => {
    const resolvers: Array<() => void> = [];
    vi.mocked(devTodosService.list).mockImplementation(
      (query) =>
        new Promise((resolve) => {
          resolvers.push(() => {
            const items = [reportedFeature, developmentBug];
            const filtered = query?.status
              ? items.filter((item) => item.status === query.status)
              : items;
            resolve({
              items: filtered,
              total: filtered.length,
              countsByStatus: BASE_COUNTS,
            });
          });
        }),
    );

    render(<AdminDevTodosPage />);

    expect(screen.getByText('جاري تحميل لوحة التطوير…')).toBeInTheDocument();

    await waitFor(() => {
      expect(resolvers.length).toBe(5);
    });
    for (const resolve of resolvers) {
      resolve();
    }

    await waitFor(() => {
      expect(screen.getByText('إضافة تصدير PDF للتقارير')).toBeInTheDocument();
    });

    const stageLabels = ['مسودة', 'مُبلّغ عنه', 'قيد المعالجة', 'قيد التطوير', 'منشور'];
    for (const label of stageLabels) {
      expect(screen.getByTestId(`stage-column-${label}`)).toBeInTheDocument();
    }

    const reportedColumn = screen.getByTestId('stage-column-مُبلّغ عنه');
    expect(within(reportedColumn).getByText('إضافة تصدير PDF للتقارير')).toBeInTheDocument();

    const draftColumn = screen.getByTestId('stage-column-مسودة');
    expect(within(draftColumn).getByText('لا توجد عناصر')).toBeInTheDocument();

    const publishedColumn = screen.getByTestId('stage-column-منشور');
    expect(within(publishedColumn).getByText('لا توجد عناصر')).toBeInTheDocument();
  });

  it('navigates to /admin/dev-todos/[id] on board card click', async () => {
    const user = userEvent.setup();
    mockBoardResponses();

    render(<AdminDevTodosPage />);

    const cardButton = await screen.findByRole('button', { name: /إضافة تصدير PDF للتقارير/ });
    await user.click(cardButton);

    expect(mockPush).toHaveBeenCalledWith('/admin/dev-todos/101');
  });

  it('toggles between board and list views', async () => {
    const user = userEvent.setup();
    mockBoardResponses();

    render(<AdminDevTodosPage />);

    await screen.findByTestId('stage-column-مسودة');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'عرض الجدول' }));

    await waitFor(() => {
      expect(screen.getByRole('table')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('stage-column-مسودة')).not.toBeInTheDocument();
    expect(screen.getByText('إضافة تصدير PDF للتقارير')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'عرض البطاقات' }));

    await waitFor(() => {
      expect(screen.getByTestId('stage-column-مسودة')).toBeInTheDocument();
    });
  });

  it('supports table codes, sorting, stage grouping, and interactive KPI filtering', async () => {
    const user = userEvent.setup();
    mockBoardResponses();

    render(<AdminDevTodosPage />);

    await screen.findByTestId('stage-column-مسودة');

    // Clicking a stage KPI card switches to list view filtered by that status
    await user.click(screen.getByRole('button', { name: /^مُبلّغ عنه/ }));

    await waitFor(() => {
      expect(devTodosService.list).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'reported' }),
      );
    });
    const table = await screen.findByRole('table');
    expect(within(table).getByText('DEV-101')).toBeInTheDocument();

    // Clear stage filter to see both items and toggle grouping by stage
    await user.click(screen.getByRole('button', { name: 'مسح الفلاتر' }));

    await waitFor(() => {
      expect(within(table).getByText('BUG-102')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /تجميع حسب المرحلة/ }));
    expect(within(table).getByText('مُبلّغ عنه', { selector: 'span.text-xs.font-bold' })).toBeInTheDocument();
    expect(within(table).getByText('قيد التطوير', { selector: 'span.text-xs.font-bold' })).toBeInTheDocument();

    // Clicking a table row navigates to the detail page
    const row = within(table).getByText('إضافة تصدير PDF للتقارير').closest('tr');
    expect(row).not.toBeNull();
    await user.click(row as HTMLElement);

    expect(mockPush).toHaveBeenCalledWith('/admin/dev-todos/101');
  });
});
