import type {
  AccountStatus,
  ActivateMembersInput,
  MemberDetailView,
  MemberRow,
  RejectMemberInput,
  SetPastYearEditInput,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export type MemberStatusFilter = AccountStatus | 'ALL';

export interface MembersListParams {
  status?: MemberStatusFilter;
  page?: number;
  pageSize?: number;
  wilaya?: string;
  q?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface MembersPage {
  items: MemberRow[];
  total: number;
}

/** Admin review of adviser accounts: activation, rejection, suspension, past-year edits. */
export const adminMembersService = {
  list: (params: MembersListParams) => {
    const sp = new URLSearchParams();
    if (params.status && params.status !== 'ALL') sp.set('status', params.status);
    sp.set('page', String(params.page ?? 1));
    sp.set('pageSize', String(params.pageSize ?? 50));
    if (params.wilaya) sp.set('wilaya', params.wilaya);
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
    return apiFetch<MembersPage>(`/admin/members?${sp.toString()}`);
  },

  activate: (input: ActivateMembersInput) =>
    apiFetch<void>('/admin/members/activate', { method: 'POST', body: JSON.stringify(input) }),

  reject: (userId: number, input: RejectMemberInput) =>
    apiFetch<void>(`/admin/members/${userId}/reject`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  suspend: (userId: number) =>
    apiFetch<void>(`/admin/members/${userId}/suspend`, { method: 'POST' }),

  reinstate: (userId: number) =>
    apiFetch<void>(`/admin/members/${userId}/reinstate`, { method: 'POST' }),

  /** Allow or forbid an adviser to edit last year's data. */
  setPastYearEdit: (userId: number, input: SetPastYearEditInput) =>
    apiFetch<void>(`/admin/members/${userId}/past-year-edit`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  getById: (userId: number) => apiFetch<MemberDetailView>(`/admin/members/${userId}`),
};
