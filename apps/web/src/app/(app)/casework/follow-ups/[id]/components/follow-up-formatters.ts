import type { FollowUpRow, TimelineEntry } from '@oriachad/shared';
import type { ChatterActivity } from '@/components/odoo/Chatter';

export const OUTCOME_AR: Record<string, string> = {
  RESOLVED: 'حُلّت',
  CONTINUE: 'تستمر',
  REFERRED: 'أحيلت',
};

export const INTERVIEW_STATUS_META: Record<
  string,
  { label: string; badgeClass: string; dotClass: string }
> = {
  DONE: {
    label: 'منجزة',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    dotClass: 'bg-emerald-500',
  },
  IN_PROGRESS: {
    label: 'جارية',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-700',
    dotClass: 'bg-amber-500',
  },
  CANCELLED: {
    label: 'ملغاة',
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-600',
    dotClass: 'bg-slate-400',
  },
  SCHEDULED: {
    label: 'مجدولة',
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-700',
    dotClass: 'bg-blue-500',
  },
};

export function formatArabicDate(raw?: string | null): string {
  if (!raw) return '—';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  try {
    return new Intl.DateTimeFormat('ar-DZ', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return raw;
  }
}

export function parseIndicators(row: FollowUpRow | null): string[] {
  if (!row) return [];
  const raw = row.description?.trim() || row.diagnosisTitle?.trim() || '';
  if (!raw) return [];
  return raw
    .split(/[,،•\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function buildChatterActivities(timeline: TimelineEntry[]): ChatterActivity[] {
  return timeline.map((e, idx) => {
    if (e.kind === 'OPENED') {
      return {
        id: `open-${idx}`,
        author: 'النظام',
        date: e.date ?? '—',
        title: 'فُتحت المتابعة',
        content: e.titleAr,
        type: 'system',
      };
    }
    if (e.kind === 'CLOSED') {
      return {
        id: `close-${idx}`,
        author: 'المستشار',
        date: e.date ?? '—',
        title: `أُغلقت (${e.status === 'RESOLVED' ? 'حُلّت' : 'أحيلت'})`,
        content: e.summary,
        type: 'system',
      };
    }
    if (e.kind === 'INTERVIEW') {
      return {
        id: `interview-${e.interviewId}`,
        author: 'المستشار',
        date: e.date ?? '—',
        title: `مقابلة رقم ${e.number}`,
        content: `${e.diagnosisTitle ? `التشخيص: ${e.diagnosisTitle} · ` : ''}النتيجة: ${OUTCOME_AR[e.outcome ?? ''] ?? e.outcome ?? '—'}`,
        href: `/casework/interviews/${e.interviewId}`,
        type: 'interview',
      };
    }
    return {
      id: `term-${idx}`,
      author: 'الأكاديميا',
      date: e.date ?? '—',
      title: `معدل الفصل ${e.term}`,
      content: `${e.average.toFixed(2)} / 20`,
      type: 'note',
    };
  });
}
