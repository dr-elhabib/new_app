'use client';

import {
  type DevTodoCreateRequest,
  type DevTodoDetailView,
  type DevTodoListQueryInput,
  type DevTodoSpawnBugRequest,
  type DevTodoStatus,
  type DevTodoStatusCreateRequest,
  type DevTodoStatusUpdateRequest,
  type DevTodoStatusView,
  type DevTodoSummaryView,
  type DevTodoTransitionInput,
  type DevTodoUpdateInput,
} from '@oriachad/shared';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { DEFAULT_DEV_TODO_STATUSES } from '@/app/(admin)/admin/dev-todos/_components/dev-todo-stages';
import { devTodosService } from '@/services/dev-todos.service';

const FALLBACK_ERROR_MESSAGE = 'تعذر تحميل بيانات التطوير';
const BOARD_STATUS_LIMIT = 50;

const EMPTY_COUNTS_BY_STATUS: Record<DevTodoStatus, number> = {
  draft: 0,
  reported: 0,
  processing: 0,
  development: 0,
  published: 0,
};

type ViewMode = 'list' | 'board';

export interface DevTodosContextValue {
  items: DevTodoSummaryView[];
  total: number;
  countsByStatus: Record<DevTodoStatus, number>;
  statuses: DevTodoStatusView[];
  loading: boolean;
  error: string | null;
  loadError: string | null;
  filters: Partial<DevTodoListQueryInput>;
  setFilters: (filters: Partial<DevTodoListQueryInput>) => void;
  loadList: (overrideFilters?: Partial<DevTodoListQueryInput>) => Promise<void>;
  loadBoard: (overrideFilters?: Partial<DevTodoListQueryInput>) => Promise<void>;
  refreshStatuses: () => Promise<void>;
  createStatus: (input: DevTodoStatusCreateRequest) => Promise<DevTodoStatusView>;
  updateStatus: (id: number, input: DevTodoStatusUpdateRequest) => Promise<DevTodoStatusView>;
  deleteStatus: (id: number) => Promise<void>;
  createTodo: (input: DevTodoCreateRequest) => Promise<DevTodoDetailView>;
  updateTodo: (id: number, input: DevTodoUpdateInput) => Promise<DevTodoDetailView>;
  transitionTodo: (id: number, input: DevTodoTransitionInput) => Promise<DevTodoDetailView>;
  spawnBug: (id: number, input: DevTodoSpawnBugRequest) => Promise<DevTodoDetailView>;
  deleteTodo: (id: number) => Promise<void>;
}

const DevTodosContext = createContext<DevTodosContextValue | null>(null);

/** Provides server state and mutations for the admin development cycle tracker. */
export function DevTodosProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<DevTodoSummaryView[]>([]);
  const [total, setTotal] = useState(0);
  const [countsByStatus, setCountsByStatus] =
    useState<Record<DevTodoStatus, number>>(EMPTY_COUNTS_BY_STATUS);
  const [statuses, setStatuses] = useState<DevTodoStatusView[]>(DEFAULT_DEV_TODO_STATUSES);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filters, setFiltersState] = useState<Partial<DevTodoListQueryInput>>({});

  const modeRef = useRef<ViewMode>('list');
  const filtersRef = useRef<Partial<DevTodoListQueryInput>>({});
  const requestSeqRef = useRef(0);
  const statusesRef = useRef<DevTodoStatusView[]>(DEFAULT_DEV_TODO_STATUSES);

  const setFilters = useCallback((nextFilters: Partial<DevTodoListQueryInput>) => {
    filtersRef.current = nextFilters;
    setFiltersState(nextFilters);
  }, []);

  const loadList = useCallback(async (overrideFilters?: Partial<DevTodoListQueryInput>) => {
    modeRef.current = 'list';
    if (overrideFilters !== undefined) {
      filtersRef.current = overrideFilters;
      setFiltersState(overrideFilters);
    }
    const activeFilters = overrideFilters ?? filtersRef.current;
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    setLoadError(null);
    try {
      const res = await devTodosService.list(activeFilters);
      if (seq !== requestSeqRef.current) return;
      setItems(res.items);
      setTotal(res.total);
      setCountsByStatus(res.countsByStatus ?? EMPTY_COUNTS_BY_STATUS);
      if (Array.isArray(res.statuses) && res.statuses.length > 0) {
        statusesRef.current = res.statuses;
        setStatuses(res.statuses);
      }
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      const message = err instanceof Error ? err.message : FALLBACK_ERROR_MESSAGE;
      setLoadError(message);
      setError(message);
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const loadBoard = useCallback(async (overrideFilters?: Partial<DevTodoListQueryInput>) => {
    modeRef.current = 'board';
    if (overrideFilters !== undefined) {
      filtersRef.current = overrideFilters;
      setFiltersState(overrideFilters);
    }
    const activeFilters = overrideFilters ?? filtersRef.current;
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    setLoadError(null);
    try {
      // Fetch statuses first (or fall back to defaults if mock doesn't implement /statuses)
      let activeStatuses = statusesRef.current;
      try {
        const fetched = await devTodosService.listStatuses();
        if (Array.isArray(fetched) && fetched.length > 0) {
          activeStatuses = fetched;
          statusesRef.current = fetched;
          if (seq === requestSeqRef.current) setStatuses(fetched);
        }
      } catch {
        // Keep current/default statuses if endpoint is mocked or unavailable
      }

      const responses = await Promise.all(
        activeStatuses.map((s) =>
          devTodosService.list({
            ...activeFilters,
            status: s.key,
            limit: BOARD_STATUS_LIMIT,
          }),
        ),
      );
      if (seq !== requestSeqRef.current) return;
      const deduplicated = new Map<number, DevTodoSummaryView>();
      for (const response of responses) {
        for (const item of response.items) {
          if (!deduplicated.has(item.id)) {
            deduplicated.set(item.id, item);
          }
        }
      }
      setItems(Array.from(deduplicated.values()));
      setTotal(responses.reduce((sum, response) => sum + response.total, 0));
      setCountsByStatus(responses[0]?.countsByStatus ?? EMPTY_COUNTS_BY_STATUS);
      const firstWithStatuses = responses.find((r) => Array.isArray(r.statuses) && r.statuses.length > 0);
      if (firstWithStatuses?.statuses) {
        statusesRef.current = firstWithStatuses.statuses;
        setStatuses(firstWithStatuses.statuses);
      }
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      const message = err instanceof Error ? err.message : FALLBACK_ERROR_MESSAGE;
      setLoadError(message);
      setError(message);
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const refreshActiveView = useCallback(async () => {
    if (modeRef.current === 'board') {
      await loadBoard();
      return;
    }
    await loadList();
  }, [loadBoard, loadList]);

  const runMutation = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T> => {
      setError(null);
      try {
        const result = await action();
        await refreshActiveView();
        return result;
      } catch (err) {
        setError(err instanceof Error ? err.message : FALLBACK_ERROR_MESSAGE);
        throw err;
      }
    },
    [refreshActiveView],
  );

  const createTodo = useCallback(
    (input: DevTodoCreateRequest) => runMutation(() => devTodosService.create(input)),
    [runMutation],
  );

  const updateTodo = useCallback(
    (id: number, input: DevTodoUpdateInput) => runMutation(() => devTodosService.update(id, input)),
    [runMutation],
  );

  const transitionTodo = useCallback(
    (id: number, input: DevTodoTransitionInput) =>
      runMutation(() => devTodosService.transition(id, input)),
    [runMutation],
  );

  const spawnBug = useCallback(
    (id: number, input: DevTodoSpawnBugRequest) =>
      runMutation(() => devTodosService.spawnBug(id, input)),
    [runMutation],
  );

  const deleteTodo = useCallback(
    (id: number) => runMutation(() => devTodosService.remove(id)),
    [runMutation],
  );

  const refreshStatuses = useCallback(async () => {
    const next = await devTodosService.listStatuses();
    statusesRef.current = next;
    setStatuses(next);
  }, []);

  const createStatus = useCallback(
    async (input: DevTodoStatusCreateRequest) => {
      const created = await devTodosService.createStatus(input);
      await refreshStatuses();
      return created;
    },
    [refreshStatuses],
  );

  const updateStatus = useCallback(
    async (id: number, input: DevTodoStatusUpdateRequest) => {
      const updated = await devTodosService.updateStatus(id, input);
      await refreshStatuses();
      return updated;
    },
    [refreshStatuses],
  );

  const deleteStatus = useCallback(
    async (id: number) => {
      await devTodosService.deleteStatus(id);
      await refreshStatuses();
    },
    [refreshStatuses],
  );

  const value = useMemo<DevTodosContextValue>(
    () => ({
      items,
      total,
      countsByStatus,
      statuses,
      loading,
      error,
      loadError,
      filters,
      setFilters,
      loadList,
      loadBoard,
      refreshStatuses,
      createStatus,
      updateStatus,
      deleteStatus,
      createTodo,
      updateTodo,
      transitionTodo,
      spawnBug,
      deleteTodo,
    }),
    [
      items,
      total,
      countsByStatus,
      statuses,
      loading,
      error,
      loadError,
      filters,
      setFilters,
      loadList,
      loadBoard,
      refreshStatuses,
      createStatus,
      updateStatus,
      deleteStatus,
      createTodo,
      updateTodo,
      transitionTodo,
      spawnBug,
      deleteTodo,
    ],
  );

  return <DevTodosContext.Provider value={value}>{children}</DevTodosContext.Provider>;
}

/** Returns the admin development cycle tracker context; throws outside `<DevTodosProvider>`. */
export function useDevTodos(): DevTodosContextValue {
  const ctx = useContext(DevTodosContext);
  if (!ctx) {
    throw new Error('useDevTodos must be used within <DevTodosProvider>');
  }
  return ctx;
}
