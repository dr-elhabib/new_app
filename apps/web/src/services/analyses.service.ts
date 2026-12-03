import type {
  AnalysisCardDataset,
  CardSnapshotResponse,
  FollowUpRow,
  GroupView,
  InterviewView,
  PastSchoolingGroupInput,
  PastSchoolingInterviewInput,
  PastSchoolingResponse,
  TermAnalysisFollowUpInput,
  TermAnalysisGroupInput,
  TermAnalysisInterviewInput,
  TermAnalysisResponse,
  TermAnalysisSaveInput,
  TermKey,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { getSelectedYearId } from '@/lib/session';

export const analysesService = {
  /** The last computed analysis-card snapshot for the selected year. */
  cards: () => apiFetch<CardSnapshotResponse>('/analyses/cards'),

  /** Live interviews & follow-ups summary when no full analysis snapshot exists yet. */
  caseworkSummary: () => apiFetch<AnalysisCardDataset>('/analyses/cards/casework-summary'),

  /** Recompute and store the analysis cards; returns the new snapshot. */
  computeCards: () => apiFetch<CardSnapshotResponse>('/analyses/cards/compute', { method: 'POST' }),

  /** Past-schooling findings; `run` re-executes the rules instead of reading the last result. */
  pastSchooling: (params: { q?: string; run?: boolean } = {}) => {
    const sp = new URLSearchParams();
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.run) sp.set('run', 'true');
    const qs = sp.toString();
    return apiFetch<PastSchoolingResponse>(`/analyses/past-schooling${qs ? `?${qs}` : ''}`);
  },

  /** Turn a rule's findings into a guidance group. */
  groupFromRule: (input: PastSchoolingGroupInput) =>
    apiFetch<GroupView>('/analyses/past-schooling/groups', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** Plan an interview for one student a rule flagged. */
  interviewFromRule: (input: PastSchoolingInterviewInput) =>
    apiFetch<InterviewView>('/analyses/past-schooling/interviews', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** Live term analysis (or readiness-only when `run` is false). */
  termAnalysis: (term: TermKey, run = false) =>
    apiFetch<TermAnalysisResponse>(`/analyses/term-analysis?term=${term}&run=${run}`),

  /** Save a dated copy of the term's result; completes the term's analysis step. */
  saveTermAnalysis: (input: TermAnalysisSaveInput) =>
    apiFetch<{ savedAt: string }>('/analyses/term-analysis/save', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** Turn a term-analysis rule's proposed group (from the saved copy) into a guidance group. */
  termGroupFromRule: (input: TermAnalysisGroupInput) =>
    apiFetch<GroupView>('/analyses/term-analysis/groups', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** Plan an interview for a student a term-analysis rule matched; a retry with the same id is a no-op. */
  termInterviewFromRule: (input: TermAnalysisInterviewInput) =>
    apiFetch<InterviewView>('/analyses/term-analysis/interviews', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** Create (or reuse an open) individual follow-up / review card for a matched student. */
  termFollowUpFromRule: (input: TermAnalysisFollowUpInput) =>
    apiFetch<FollowUpRow>('/analyses/term-analysis/follow-ups', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** Download the term-analysis tables as an `.xlsx` workbook. */
  exportTermAnalysisXlsx: async (term: TermKey): Promise<Blob> => {
    const headers = new Headers();
    const year = getSelectedYearId();
    if (year !== null) headers.set('x-school-year', String(year));
    const res = await fetch(`/api/analyses/term-analysis/export.xlsx?term=${term}`, {
      credentials: 'include',
      headers,
    });
    if (!res.ok) throw new Error('تعذر تصدير ملف Excel.');
    return res.blob();
  },
};
