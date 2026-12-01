import type {
  JournalCreateInput,
  JournalEntryView,
  JournalReport,
  OfficialReportKind,
  OfficialReportView,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export interface JournalListParams {
  from: string;
  to: string;
  limit?: number;
  type?: string;
  q?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface JournalPage {
  items: JournalEntryView[];
  total: number;
}

export type JournalReportKind = 'daily' | 'monthly' | 'term';

export const journalService = {
  list: (params: JournalListParams) => {
    const sp = new URLSearchParams();
    sp.set('from', params.from);
    sp.set('to', params.to);
    if (params.limit !== undefined) sp.set('limit', String(params.limit));
    if (params.type) sp.set('type', params.type);
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
    return apiFetch<JournalPage>(`/journal?${sp.toString()}`);
  },

  create: (input: JournalCreateInput) =>
    apiFetch<JournalEntryView>('/journal', { method: 'POST', body: JSON.stringify(input) }),

  remove: (id: number) => apiFetch<void>(`/journal/${id}`, { method: 'DELETE' }),

  /** A printable activity report; `period` selects the day/month/term it covers. */
  report: (kind: string, period?: string | null) =>
    apiFetch<JournalReport>(
      `/journal/reports/${kind}${period ? `?period=${encodeURIComponent(period)}` : ''}`,
    ),

  /** The official monthly/term/annual activity report; `period` selects what it covers. */
  officialReport: (kind: OfficialReportKind, period?: string | null) =>
    apiFetch<OfficialReportView>(
      `/journal/official-reports/${kind}${period ? `?period=${encodeURIComponent(period)}` : ''}`,
    ),
};
