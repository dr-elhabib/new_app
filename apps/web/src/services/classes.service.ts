import type {
  ArchiveClassInput,
  ClassDetail,
  ClassRow,
  CreateClassInput,
  PatchClassInput,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export interface ClassesListParams {
  level?: string;
  hasStudents?: boolean;
  hasRepeaters?: boolean;
  q?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export const classesService = {
  /** Classes of the selected year; with no params, every class (used by pickers). */
  list: (params: ClassesListParams = {}) => {
    const sp = new URLSearchParams();
    if (params.level) sp.set('level', params.level);
    if (params.hasStudents) sp.set('hasStudents', 'true');
    if (params.hasRepeaters) sp.set('hasRepeaters', 'true');
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
    const qs = sp.toString();
    return apiFetch<ClassRow[]>(`/classes${qs ? `?${qs}` : ''}`);
  },

  getById: (id: number) => apiFetch<ClassDetail>(`/classes/${id}`),

  create: (input: CreateClassInput) =>
    apiFetch<ClassRow>('/classes', { method: 'POST', body: JSON.stringify(input) }),

  patch: (id: number, input: PatchClassInput) =>
    apiFetch<ClassDetail>(`/classes/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),

  /** Archive a class, optionally moving its students to another class first. */
  archive: (id: number, input: ArchiveClassInput) =>
    apiFetch<{ ok: true }>(`/classes/${id}/archive`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
