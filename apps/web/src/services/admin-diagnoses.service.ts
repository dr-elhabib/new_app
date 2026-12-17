import type {
  AdviserSupportDto,
  CreateDiagnosisInput,
  DiagnosisView,
  UpdateDiagnosisInput,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export interface AdminDiagnosesListParams {
  category?: string;
  analysis?: string;
  q?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/**
 * Admin management of the official diagnosis catalogue, plus review of advisers' suggested
 * supports (the API groups both under the same controller).
 */
export const adminDiagnosesService = {
  list: (params: AdminDiagnosesListParams = {}) => {
    const sp = new URLSearchParams();
    if (params.category) sp.set('category', params.category);
    if (params.analysis) sp.set('analysis', params.analysis);
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
    const qs = sp.toString();
    return apiFetch<DiagnosisView[]>(`/admin/diagnoses${qs ? `?${qs}` : ''}`);
  },

  get: (id: number) => apiFetch<DiagnosisView>(`/admin/diagnoses/${id}`),

  create: (input: CreateDiagnosisInput) =>
    apiFetch<DiagnosisView>('/admin/diagnoses', { method: 'POST', body: JSON.stringify(input) }),

  /** Updating bumps the diagnosis version. */
  update: (id: number, input: UpdateDiagnosisInput) =>
    apiFetch<DiagnosisView>(`/admin/diagnoses/${id}`, { method: 'PUT', body: JSON.stringify(input) }),

  archive: (id: number) => apiFetch<void>(`/admin/diagnoses/${id}/archive`, { method: 'POST' }),

  // ── Advisers' suggested supports ──────────────────────────────────────
  suggestions: () => apiFetch<AdviserSupportDto[]>('/admin/supports/suggestions'),

  acceptSuggestion: (id: number) =>
    apiFetch<void>(`/admin/supports/${id}/accept`, { method: 'POST' }),

  declineSuggestion: (id: number) =>
    apiFetch<void>(`/admin/supports/${id}/decline`, { method: 'POST' }),
};
