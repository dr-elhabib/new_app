import type {
  InterviewConductRequest,
  InterviewCreateRequest,
  InterviewEndRequest,
  InterviewExport,
  InterviewKind,
  InterviewsPage,
  InterviewStatus,
  InterviewUpdateInput,
  InterviewView,
  SelectSupportsInput,
  SelectSupportsView,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import type { InterviewDraft } from '@/lib/offline-casework';

export interface InterviewsListParams {
  page?: number;
  limit?: number;
  status?: InterviewStatus;
  kind?: InterviewKind;
  withParent?: boolean;
  sortBy?: 'number' | 'scheduledAt';
  sortOrder?: 'asc' | 'desc';
  q?: string;
  studentId?: number;
}

export const interviewsService = {
  /** Params are sent in the order given; empty values are omitted. */
  list: (params: InterviewsListParams = {}) => {
    const sp = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') sp.set(key, String(value));
    }
    const qs = sp.toString();
    return apiFetch<InterviewsPage>(`/interviews${qs ? `?${qs}` : ''}`);
  },

  getById: (id: number) => apiFetch<InterviewView>(`/interviews/${id}`),

  create: (input: InterviewCreateRequest) =>
    apiFetch<InterviewView>('/interviews', { method: 'POST', body: JSON.stringify(input) }),

  update: (id: number, input: InterviewUpdateInput) =>
    apiFetch<InterviewView>(`/interviews/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),

  start: (id: number) => apiFetch<InterviewView>(`/interviews/${id}/start`, { method: 'POST' }),

  conduct: (id: number, input: InterviewConductRequest) =>
    apiFetch<InterviewView>(`/interviews/${id}/conduct`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** End a conducted interview; `openNewInterview` clones it into a new scheduled one. */
  end: (id: number, input: InterviewEndRequest = {}) =>
    apiFetch<InterviewView>(`/interviews/${id}/end`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  cancel: (id: number) => apiFetch<InterviewView>(`/interviews/${id}/cancel`, { method: 'POST' }),

  reopen: (id: number) => apiFetch<InterviewView>(`/interviews/${id}/reopen`, { method: 'POST' }),

  selectSupports: (id: number, input: SelectSupportsInput) =>
    apiFetch<SelectSupportsView>(`/interviews/${id}/select-supports`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** The printable record (never includes confidential notes). */
  print: (id: number) => apiFetch<InterviewExport>(`/interviews/${id}/print`),

  /**
   * Send an interview drafted offline. Idempotent on the draft's `clientSubmissionId`: the API
   * answers 201 for a new interview and 200 with the original one on a retry.
   */
  submit: (draft: InterviewDraft) =>
    apiFetch<{ id: number }>('/interviews/submit', { method: 'POST', body: JSON.stringify(draft) }),
};
