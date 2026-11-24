import type {
  AssignClassesInput,
  CreateProfessorInput,
  PatchProfessorInput,
  ProfessorRow,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export interface ProfessorsListParams {
  limit?: number;
  subject?: string;
  /** `true` active only, `false` inactive only, omitted for both. */
  active?: boolean;
  q?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ProfessorsPage {
  items: ProfessorRow[];
  total: number;
}

export const professorsService = {
  list: (params: ProfessorsListParams = {}) => {
    const sp = new URLSearchParams();
    if (params.limit !== undefined) sp.set('limit', String(params.limit));
    if (params.subject) sp.set('subject', params.subject);
    if (params.active !== undefined) sp.set('active', String(params.active));
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
    return apiFetch<ProfessorsPage>(`/professors?${sp.toString()}`);
  },

  create: (input: CreateProfessorInput) =>
    apiFetch<ProfessorRow>('/professors', { method: 'POST', body: JSON.stringify(input) }),

  patch: (id: number, input: PatchProfessorInput) =>
    apiFetch<ProfessorRow>(`/professors/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),

  /** Replace the classes a professor teaches this year. */
  assignClasses: (id: number, input: AssignClassesInput) =>
    apiFetch<void>(`/professors/${id}/assignments`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
};
