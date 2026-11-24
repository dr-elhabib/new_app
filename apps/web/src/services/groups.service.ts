import type {
  GroupCreateInput,
  GroupMembersInput,
  GroupRow,
  GroupSource,
  GroupView,
  InterviewView,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export interface GroupsListParams {
  limit?: number;
  q?: string;
  source?: GroupSource;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface GroupsPage {
  items: GroupRow[];
  total: number;
}

export const groupsService = {
  list: (params: GroupsListParams = {}) => {
    const sp = new URLSearchParams();
    if (params.limit !== undefined) sp.set('limit', String(params.limit));
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.source) sp.set('source', params.source);
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
    const qs = sp.toString();
    return apiFetch<GroupsPage>(`/groups${qs ? `?${qs}` : ''}`);
  },

  getById: (id: number) => apiFetch<GroupView>(`/groups/${id}`),

  create: (input: GroupCreateInput) =>
    apiFetch<GroupView>('/groups', { method: 'POST', body: JSON.stringify(input) }),

  /** Replace the group's members with exactly these students. */
  setMembers: (id: number, input: GroupMembersInput) =>
    apiFetch<GroupView>(`/groups/${id}/members`, { method: 'PUT', body: JSON.stringify(input) }),

  /** Start a new group session (a GROUP interview). */
  newSession: (id: number) => apiFetch<InterviewView>(`/groups/${id}/sessions`, { method: 'POST' }),

  archive: (id: number) => apiFetch<void>(`/groups/${id}/archive`, { method: 'POST' }),
};
