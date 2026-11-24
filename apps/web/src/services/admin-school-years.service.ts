import type { SchoolYearAdminView, SchoolYearInput } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export interface AdminSchoolYearsListParams {
  status?: 'PUBLISHED' | 'DRAFT';
  q?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/** Admin management of school years, their terms and holidays. */
export const adminSchoolYearsService = {
  list: (params: AdminSchoolYearsListParams = {}) => {
    const sp = new URLSearchParams();
    if (params.status) sp.set('status', params.status);
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
    const qs = sp.toString();
    return apiFetch<SchoolYearAdminView[]>(`/admin/school-years${qs ? `?${qs}` : ''}`);
  },

  create: (input: SchoolYearInput) =>
    apiFetch<{ id: number }>('/admin/school-years', { method: 'POST', body: JSON.stringify(input) }),

  update: (id: number, input: SchoolYearInput) =>
    apiFetch<{ success: true }>(`/admin/school-years/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  /** Make a year visible to advisers. */
  publish: (id: number) => apiFetch<void>(`/admin/school-years/${id}/publish`, { method: 'POST' }),
};
