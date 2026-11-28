import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEV_TODO_STATUSES,
  type DevTodoDetailView,
  type DevTodoListResponse,
  type DevTodoStatus,
  type DevTodoSummaryView,
} from '@oriachad/shared';
import { devTodosService } from '@/services/dev-todos.service';
import { DevTodosProvider, useDevTodos } from './dev-todos-context';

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

const mockedService = vi.mocked(devTodosService);

function makeSummary(overrides: Partial<DevTodoSummaryView> = {}): DevTodoSummaryView {
  return {
    id: 1,
    title: 'تطوير لوحة المهام',
    type: 'feature',
    status: 'reported',
    priority: 'medium',
    parentTodoId: null,
    childBugCount: 0,
    reportedAt: '2026-11-28T10:00:00.000Z',
    publishedAt: null,
    createdAt: '2026-11-28T10:00:00.000Z',
    updatedAt: '2026-11-28T10:00:00.000Z',
    ...overrides,
  };
}

function makeDetail(overrides: Partial<DevTodoDetailView> = {}): DevTodoDetailView {
  return {
    ...makeSummary(overrides),
    description: null,
    parent: null,
    childBugs: [],
    events: [],
    comments: [],
    attachments: [],
    ...overrides,
  };
}

const DEFAULT_COUNTS: Record<DevTodoStatus, number> = {
  draft: 1,
  reported: 2,
  processing: 0,
  development: 1,
  published: 0,
};

function wrapper({ children }: { children: ReactNode }) {
  return <DevTodosProvider>{children}</DevTodosProvider>;
}

describe('DevTodosContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws when useDevTodos is called outside <DevTodosProvider>', () => {
    expect(() => renderHook(() => useDevTodos())).toThrow(
      'useDevTodos must be used within <DevTodosProvider>',
    );
  });

  it('loadBoard fetches all statuses in parallel with limit 50, deduplicates items, and updates countsByStatus', async () => {
    const sharedItem = makeSummary({ id: 10, status: 'draft', title: 'عنصر مشترك' });
    const reportedItem = makeSummary({ id: 11, status: 'reported', title: 'مهمة مبلغ عنها' });
    const devItem = makeSummary({ id: 12, status: 'development', title: 'قيد التطوير' });

    mockedService.list.mockImplementation(async (query = {}): Promise<DevTodoListResponse> => {
      if (query.status === 'draft') {
        return { items: [sharedItem], total: 1, countsByStatus: DEFAULT_COUNTS };
      }
      if (query.status === 'reported') {
        return { items: [sharedItem, reportedItem], total: 2, countsByStatus: DEFAULT_COUNTS };
      }
      if (query.status === 'development') {
        return { items: [devItem], total: 1, countsByStatus: DEFAULT_COUNTS };
      }
      return { items: [], total: 0, countsByStatus: DEFAULT_COUNTS };
    });

    const { result } = renderHook(() => useDevTodos(), { wrapper });

    await act(async () => {
      await result.current.loadBoard();
    });

    expect(mockedService.list).toHaveBeenCalledTimes(DEV_TODO_STATUSES.length);
    for (const status of DEV_TODO_STATUSES) {
      expect(mockedService.list).toHaveBeenCalledWith(
        expect.objectContaining({ status, limit: 50 }),
      );
    }

    expect(result.current.items.map((item) => item.id)).toEqual([10, 11, 12]);
    expect(result.current.countsByStatus).toEqual(DEFAULT_COUNTS);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('transitionTodo calls devTodosService.transition, refreshes active view, and surfaces errors on failure', async () => {
    const updatedDetail = makeDetail({ id: 5, status: 'processing' });
    mockedService.list.mockResolvedValue({
      items: [makeSummary({ id: 5, status: 'reported' })],
      total: 1,
      countsByStatus: DEFAULT_COUNTS,
    });
    mockedService.transition.mockResolvedValue(updatedDetail);

    const { result } = renderHook(() => useDevTodos(), { wrapper });

    // Start in list mode
    await act(async () => {
      await result.current.loadList();
    });
    expect(mockedService.list).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.transitionTodo(5, { toStatus: 'processing', note: 'بدء المعالجة' });
    });

    expect(mockedService.transition).toHaveBeenCalledWith(5, {
      toStatus: 'processing',
      note: 'بدء المعالجة',
    });
    // Refreshed list view (1 initial + 1 refresh)
    expect(mockedService.list).toHaveBeenCalledTimes(2);

    // Switch to board mode and verify transition refreshes board view
    mockedService.list.mockClear();
    await act(async () => {
      await result.current.loadBoard();
    });
    expect(mockedService.list).toHaveBeenCalledTimes(DEV_TODO_STATUSES.length);

    mockedService.list.mockClear();
    await act(async () => {
      await result.current.transitionTodo(5, { toStatus: 'development' });
    });
    expect(mockedService.list).toHaveBeenCalledTimes(DEV_TODO_STATUSES.length);

    // Error surfacing on failure
    mockedService.transition.mockRejectedValueOnce(new Error('الانتقال غير مسموح'));

    await act(async () => {
      await expect(
        result.current.transitionTodo(5, { toStatus: 'published' }),
      ).rejects.toThrow('الانتقال غير مسموح');
    });

    await waitFor(() => {
      expect(result.current.error).toBe('الانتقال غير مسموح');
    });
  });

  it('preserves active filters across mutations and keeps loaded items and loadError intact when a mutation fails', async () => {
    const item = makeSummary({ id: 7, type: 'bug', priority: 'high', status: 'reported' });
    const activeFilters = {
      type: 'bug' as const,
      priority: 'high' as const,
      search: 'جدول',
      parentTodoId: 10,
    };

    mockedService.list.mockResolvedValue({
      items: [item],
      total: 1,
      countsByStatus: DEFAULT_COUNTS,
    });
    mockedService.transition.mockResolvedValue(
      makeDetail({ id: 7, type: 'bug', priority: 'high', status: 'processing' }),
    );

    const { result } = renderHook(() => useDevTodos(), { wrapper });

    await act(async () => {
      await result.current.loadBoard(activeFilters);
    });

    expect(result.current.filters).toEqual(activeFilters);
    mockedService.list.mockClear();

    await act(async () => {
      await result.current.transitionTodo(7, { toStatus: 'processing' });
    });

    expect(mockedService.list).toHaveBeenCalledTimes(DEV_TODO_STATUSES.length);
    for (const status of DEV_TODO_STATUSES) {
      expect(mockedService.list).toHaveBeenCalledWith({
        ...activeFilters,
        status,
        limit: 50,
      });
    }

    mockedService.transition.mockRejectedValueOnce(new Error('فشل التحديث'));

    await act(async () => {
      await expect(
        result.current.transitionTodo(7, { toStatus: 'development' }),
      ).rejects.toThrow('فشل التحديث');
    });

    expect(result.current.error).toBe('فشل التحديث');
    expect(result.current.loadError).toBeNull();
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0]?.id).toBe(7);
  });
});
