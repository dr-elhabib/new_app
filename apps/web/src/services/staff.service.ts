import type { StaffInput, StaffMemberView } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

/** The establishment's staff directory (headmaster, deputies, …) for the selected year. */
export const staffService = {
  list: () => apiFetch<StaffMemberView[]>('/staff'),

  create: (input: StaffInput) =>
    apiFetch<StaffMemberView>('/staff', { method: 'POST', body: JSON.stringify(input) }),

  update: (id: number, input: StaffInput) =>
    apiFetch<StaffMemberView>(`/staff/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),

  archive: (id: number) => apiFetch<void>(`/staff/${id}/archive`, { method: 'POST' }),

  /** Copy last year's staff into the selected year. */
  copyFromPrevious: () =>
    apiFetch<{ copied: number }>('/staff/copy-from-previous', { method: 'POST' }),
};
