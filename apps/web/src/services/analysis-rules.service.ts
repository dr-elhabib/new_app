import type {
  AnalysisRuleInput,
  AnalysisRuleView,
  RuleSubjectOption,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export interface AnalysisRulesListParams {
  diagnosisId: number;
  analysis?: string;
  target?: string;
  q?: string;
}

/** Admin authoring of the analysis rules attached to a diagnosis. */
export const analysisRulesService = {
  list: (params: AnalysisRulesListParams) => {
    const sp = new URLSearchParams({ diagnosisId: String(params.diagnosisId) });
    if (params.analysis && params.analysis !== 'ALL') sp.set('analysis', params.analysis);
    if (params.target && params.target !== 'ALL') sp.set('target', params.target);
    if (params.q?.trim()) sp.set('q', params.q.trim());
    return apiFetch<AnalysisRuleView[]>(`/admin/analysis-rules?${sp.toString()}`);
  },

  /** Subjects a rule may reference, annotated with level/stream scopes. */
  subjects: () => apiFetch<RuleSubjectOption[]>('/admin/analysis-rules/subjects'),

  /** The server's Arabic rendering of a draft rule (for the live preview). */
  preview: (input: AnalysisRuleInput) =>
    apiFetch<{ textAr: string }>('/admin/analysis-rules/preview', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  create: (input: AnalysisRuleInput) =>
    apiFetch<AnalysisRuleView>('/admin/analysis-rules', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  update: (id: number, input: AnalysisRuleInput) =>
    apiFetch<AnalysisRuleView>(`/admin/analysis-rules/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  archive: (id: number) =>
    apiFetch<void>(`/admin/analysis-rules/${id}/archive`, { method: 'POST' }),
};
