import type {
  ChangeClassInput,
  CreateStudentInput,
  RemoveStudentInput,
  RestoreStudentInput,
  StudentDetail,
  StudentRow,
  StudentSearchResult,
  UpdateStudentInput,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export interface StudentsStats {
  total: number;
  active: number;
  repeating: number;
  nonActive: number;
}

export interface StudentsPage {
  items: StudentRow[];
  total: number;
  stats?: StudentsStats;
}

export interface StudentsListParams {
  q?: string;
  classId?: string | number;
  status?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export const studentsService = {
  /** Quick name search (the dashboard search box). */
  search: (q: string) =>
    apiFetch<StudentSearchResult[]>(`/students/search?q=${encodeURIComponent(q)}`),

  /** Paginated, filtered list. Only the params you pass are sent. */
  list: (params: StudentsListParams = {}) => {
    const sp = new URLSearchParams();
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.classId) sp.set('classId', String(params.classId));
    if (params.status && params.status !== 'ALL') sp.set('status', params.status);
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
    if (params.page !== undefined) sp.set('page', String(params.page));
    if (params.limit !== undefined) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return apiFetch<StudentsPage>(`/students${qs ? `?${qs}` : ''}`);
  },

  getById: (id: number) => apiFetch<StudentDetail>(`/students/${id}`),

  create: (input: CreateStudentInput) =>
    apiFetch<StudentDetail>('/students', { method: 'POST', body: JSON.stringify(input) }),

  update: (id: number, input: UpdateStudentInput) =>
    apiFetch<StudentDetail>(`/students/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),

  changeClass: (id: number, input: ChangeClassInput) =>
    apiFetch<{ ok: true }>(`/students/${id}/change-class`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** Mark a student as transferred or removed (`kind`) as of `leftOn`. */
  remove: (id: number, input: RemoveStudentInput) =>
    apiFetch<{ ok: true }>(`/students/${id}/remove`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  restore: (id: number, input: RestoreStudentInput = {}) =>
    apiFetch<{ ok: true }>(`/students/${id}/restore`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
