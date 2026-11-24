import type { HelpArticleInput, HelpArticleView } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export interface AdminHelpListParams {
  type?: string;
  q?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/** Admin authoring of the help centre articles. */
export const adminHelpService = {
  list: (params: AdminHelpListParams = {}) => {
    const sp = new URLSearchParams();
    if (params.type && params.type !== 'ALL') sp.set('type', params.type);
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
    const qs = sp.toString();
    return apiFetch<HelpArticleView[]>(`/admin/help${qs ? `?${qs}` : ''}`);
  },

  create: (input: HelpArticleInput) =>
    apiFetch<HelpArticleView>('/admin/help', { method: 'POST', body: JSON.stringify(input) }),

  update: (id: number, input: HelpArticleInput) =>
    apiFetch<HelpArticleView>(`/admin/help/${id}`, { method: 'PUT', body: JSON.stringify(input) }),

  remove: (id: number) => apiFetch<void>(`/admin/help/${id}`, { method: 'DELETE' }),
};
