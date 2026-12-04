import type { AdminSpecialtyInput, SpecialtyView } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

/** Specialty catalogue for advisers and admin CRUD. */
export const specialtiesService = {
  list: async (): Promise<SpecialtyView[]> => {
    const res = await apiFetch<SpecialtyView[]>('/specialties');
    return Array.isArray(res) ? res : [];
  },

  adminList: async (): Promise<SpecialtyView[]> => {
    const res = await apiFetch<SpecialtyView[]>('/admin/specialties');
    return Array.isArray(res) ? res : [];
  },

  create: (input: AdminSpecialtyInput): Promise<SpecialtyView> =>
    apiFetch<SpecialtyView>('/admin/specialties', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  update: (id: number, input: AdminSpecialtyInput): Promise<SpecialtyView> =>
    apiFetch<SpecialtyView>(`/admin/specialties/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  retire: (id: number): Promise<SpecialtyView> =>
    apiFetch<SpecialtyView>(`/admin/specialties/${id}/retire`, {
      method: 'POST',
    }),
};
