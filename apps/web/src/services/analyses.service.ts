import type {
  AnalysisCardDataset,
  CardSnapshotResponse,
  GroupView,
  InterviewView,
  PastSchoolingGroupInput,
  PastSchoolingInterviewInput,
  PastSchoolingResponse,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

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
};
