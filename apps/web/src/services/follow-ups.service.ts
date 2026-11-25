import type {
  FollowUpCloseInput,
  FollowUpCreateRequest,
  FollowUpRow,
  FollowUpUpdateInput,
  InterviewView,
  TimelineEntry,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export interface FollowUpsListParams {
  limit?: number;
  q?: string;
  status?: 'OPEN' | 'CLOSED';
  /** With `status: 'OPEN'`: `true` inactive ones only, `false` active ones only. */
  stale?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface FollowUpsPage {
  items: FollowUpRow[];
  total: number;
  stats: { total: number; closed: number };
}

export const followUpsService = {
  list: (params: FollowUpsListParams = {}) => {
    const sp = new URLSearchParams();
    if (params.limit !== undefined) sp.set('limit', String(params.limit));
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.status) sp.set('status', params.status);
    if (params.stale !== undefined) sp.set('stale', String(params.stale));
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
    const qs = sp.toString();
    return apiFetch<FollowUpsPage>(`/follow-ups${qs ? `?${qs}` : ''}`);
  },

  /** One follow-up; rejects with NOT_FOUND when it isn't the caller's. */
  getById: (id: number) => apiFetch<FollowUpRow>(`/follow-ups/${id}`),

  timeline: (id: number) => apiFetch<TimelineEntry[]>(`/follow-ups/${id}/timeline`),

  create: (input: FollowUpCreateRequest) =>
    apiFetch<FollowUpRow>('/follow-ups', { method: 'POST', body: JSON.stringify(input) }),

  /** Start a new interview linked to this follow-up. */
  newInterview: (id: number) =>
    apiFetch<InterviewView>(`/follow-ups/${id}/interviews`, { method: 'POST' }),

  update: (id: number, input: FollowUpUpdateInput) =>
    apiFetch<FollowUpRow>(`/follow-ups/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),

  close: (id: number, input: FollowUpCloseInput) =>
    apiFetch<FollowUpRow>(`/follow-ups/${id}/close`, { method: 'POST', body: JSON.stringify(input) }),

  remove: (id: number) =>
    apiFetch<{ success: true }>(`/follow-ups/${id}`, { method: 'DELETE' }),
};
