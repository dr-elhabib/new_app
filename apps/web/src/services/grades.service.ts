import type {
  BatchGradeInput,
  GradeCompletenessView,
  GradeGrid,
  LockTermInput,
  SaveGradeMatchesInput,
  Term,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export interface GradeCompletenessParams {
  term: Term;
  status?: 'COMPLETE' | 'INCOMPLETE';
  q?: string;
}

export const gradesService = {
  /** One class's grade sheet for a term. */
  grid: (classId: number, term: Term) =>
    apiFetch<GradeGrid>(`/grades?classId=${classId}&term=${term}`),

  saveBatch: (input: BatchGradeInput) =>
    apiFetch<{ updated: number }>('/grades/batch', { method: 'POST', body: JSON.stringify(input) }),

  /** How complete each class's grades are for a term, and whether the term is locked. */
  completeness: (params: GradeCompletenessParams) => {
    const sp = new URLSearchParams({ term: params.term });
    if (params.status) sp.set('status', params.status);
    if (params.q?.trim()) sp.set('q', params.q.trim());
    return apiFetch<GradeCompletenessView>(`/grades/completeness?${sp.toString()}`);
  },

  lockTerm: (input: LockTermInput) =>
    apiFetch<void>('/grades/lock', { method: 'POST', body: JSON.stringify(input) }),

  unlockTerm: (input: LockTermInput) =>
    apiFetch<void>('/grades/unlock', { method: 'POST', body: JSON.stringify(input) }),

  /** Confirm which student an unmatched spreadsheet name refers to. */
  saveMatches: (input: SaveGradeMatchesInput) =>
    apiFetch<void>('/grades/matches', { method: 'POST', body: JSON.stringify(input) }),
};
