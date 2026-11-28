import type {
  DevTodoDetailView,
  DevTodoListResponse,
  DevTodoStatus,
  DevTodoSummaryView,
} from '@oriachad/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { devTodosService } from '@/services/dev-todos.service';
import AdminDevTodosPage from './page';

vi.mock('@/services/dev-todos.service', () => ({
  devTodosService: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    transition: vi.fn(),
    spawnBug: vi.fn(),
    remove: vi.fn(),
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

const featureDetail: DevTodoDetailView = {
  ...reportedFeature,
  description: 'تصدير جميع تقارير التوجيه بصيغة PDF.',
  parent: null,
  childBugs: [developmentBug],
  events: [
    {
      id: 1,
      eventType: 'created',
      fromStatus: null,
      toStatus: 'reported',
      relatedTodoId: null,
      relatedTodoTitle: null,
      note: 'بلاغ أولي من الإدارة',
      actorUserId: 1,
      actorName: 'المدير',
      createdAt: '2026-11-28T09:00:00.000Z',
    },
    {
      id: 2,
      eventType: 'bug_spawned',
      fromStatus: null,
      toStatus: null,
      relatedTodoId: 102,
      relatedTodoTitle: 'إصلاح محاذاة الجدول في RTL',
      note: null,
      actorUserId: 1,
      actorName: 'المدير',
      createdAt: '2026-11-28T10:00:00.000Z',
    },
  ],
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

  it('opens DevTodoDetailDrawer on item click, shows child bugs and timeline, and spawns a linked bug', async () => {
    const user = userEvent.setup();
    mockBoardResponses();
    vi.mocked(devTodosService.getById).mockResolvedValue(featureDetail);
    vi.mocked(devTodosService.spawnBug).mockResolvedValue({
      ...developmentBug,
      id: 103,
      title: 'خطأ في ترقيم الصفحات',
      description: 'الصفحة الثانية مكررة',
      parent: {
        id: reportedFeature.id,
        title: reportedFeature.title,
        type: 'feature',
        status: 'reported',
      },
      childBugs: [],
      events: [],
    });

    render(<AdminDevTodosPage />);

    const cardButton = await screen.findByRole('button', { name: /إضافة تصدير PDF للتقارير/ });
    await user.click(cardButton);

    await waitFor(() => {
      expect(devTodosService.getById).toHaveBeenCalledWith(101);
    });

    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByText('تصدير جميع تقارير التوجيه بصيغة PDF.')).toBeInTheDocument();
    expect(within(drawer).getByText('بلاغ أولي من الإدارة')).toBeInTheDocument();
    expect(within(drawer).getAllByText('إصلاح محاذاة الجدول في RTL').length).toBeGreaterThan(0);

    await user.click(within(drawer).getByRole('button', { name: /إنشاء خطأ \(Bug\)/ }));

    const bugTitleInput = await screen.findByLabelText(/عنوان الخطأ/);
    await user.type(bugTitleInput, 'خطأ في ترقيم الصفحات');
    await user.type(screen.getByLabelText(/وصف الخطأ/), 'الصفحة الثانية مكررة');
    await user.click(screen.getByRole('button', { name: 'تسجيل الخطأ' }));

    await waitFor(() => {
      expect(devTodosService.spawnBug).toHaveBeenCalledWith(
        101,
        expect.objectContaining({
          title: 'خطأ في ترقيم الصفحات',
          description: 'الصفحة الثانية مكررة',
          priority: 'high',
        }),
      );
    });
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

  it('refreshes open DevTodoDetailDrawer after editing via DevTodoFormModal', async () => {
    const user = userEvent.setup();
    const updatedFeature: DevTodoDetailView = {
      ...featureDetail,
      title: 'تصدير PDF محسّن للتقارير',
    };

    mockBoardResponses();
    vi.mocked(devTodosService.getById)
      .mockResolvedValueOnce(featureDetail)
      .mockResolvedValueOnce(updatedFeature);
    vi.mocked(devTodosService.update).mockResolvedValue(updatedFeature);

    render(<AdminDevTodosPage />);

    const cardButton = await screen.findByRole('button', { name: /إضافة تصدير PDF للتقارير/ });
    await user.click(cardButton);

    const drawer = await screen.findByRole('dialog');
    await user.click(within(drawer).getByRole('button', { name: 'تعديل' }));

    const titleInput = await screen.findByLabelText('العنوان *');
    await user.clear(titleInput);
    await user.type(titleInput, 'تصدير PDF محسّن للتقارير');
    await user.click(screen.getByRole('button', { name: 'حفظ' }));

    await waitFor(() => {
      expect(devTodosService.update).toHaveBeenCalledWith(
        101,
        expect.objectContaining({ title: 'تصدير PDF محسّن للتقارير' }),
      );
    });

    await waitFor(() => {
      expect(devTodosService.getById).toHaveBeenCalledTimes(2);
    });

    expect(await within(drawer).findByText('تصدير PDF محسّن للتقارير')).toBeInTheDocument();
  });

  it('closes confirm dialog, surfaces error in drawer, and keeps board items visible when deleteTodo fails', async () => {
    const user = userEvent.setup();
    mockBoardResponses();
    vi.mocked(devTodosService.getById).mockResolvedValue(featureDetail);
    vi.mocked(devTodosService.remove).mockRejectedValueOnce(new Error('تعذر حذف العنصر المحدد'));

    render(<AdminDevTodosPage />);

    const cardButton = await screen.findByRole('button', { name: /إضافة تصدير PDF للتقارير/ });
    await user.click(cardButton);

    const drawer = await screen.findByRole('dialog');
    await user.click(within(drawer).getByRole('button', { name: 'حذف' }));

    const confirmHeading = await screen.findByText('حذف عنصر التطوير');
    const confirmDialog = confirmHeading.closest('[role="alertdialog"], [role="dialog"]');
    expect(confirmDialog).not.toBeNull();
    await user.click(within(confirmDialog as HTMLElement).getByRole('button', { name: 'حذف' }));

    await waitFor(() => {
      expect(devTodosService.remove).toHaveBeenCalledWith(101);
    });

    await waitFor(() => {
      expect(screen.queryByText('حذف عنصر التطوير')).not.toBeInTheDocument();
    });

    expect(await within(drawer).findByRole('alert')).toHaveTextContent('تعذر حذف العنصر المحدد');
    expect(screen.getByTestId('stage-column-مُبلّغ عنه')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('stage-column-قيد التطوير')).getByText(
        'إصلاح محاذاة الجدول في RTL',
      ),
    ).toBeInTheDocument();
  });
});
