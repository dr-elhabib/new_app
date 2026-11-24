import type { AdviserSupportCreateInput, AdviserSupportDto } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

/** An adviser's own support actions attached to a diagnosis. */
export const supportsService = {
  create: (input: AdviserSupportCreateInput) =>
    apiFetch<AdviserSupportDto>('/supports', { method: 'POST', body: JSON.stringify(input) }),

  /** Propose a private support to the admins for the shared catalogue. */
  suggest: (id: number) => apiFetch<AdviserSupportDto>(`/supports/${id}/suggest`, { method: 'POST' }),
};
