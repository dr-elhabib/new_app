import type { TodayView } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export const dashboardService = {
  /** The "today" page: this week's tasks, term, upcoming items. */
  today: (signal?: AbortSignal) => apiFetch<TodayView>('/dashboard/today', { signal }),
};
