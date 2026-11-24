import type { DiagnosisView } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export interface DiagnosesListParams {
  q?: string;
  category?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export const diagnosesService = {
  /** The diagnosis catalogue visible to the adviser; with no params, every diagnosis. */
  list: (params: DiagnosesListParams = {}) => {
    const sp = new URLSearchParams();
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.category) sp.set('category', params.category);
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
    const qs = sp.toString();
    return apiFetch<DiagnosisView[]>(`/diagnoses${qs ? `?${qs}` : ''}`);
  },
};
