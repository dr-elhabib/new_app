'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import type { FollowUpRow, InterviewView, TimelineEntry } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

const OUTCOME_AR: Record<string, string> = {
  RESOLVED: 'حُلّت',
  CONTINUE: 'تستمر',
  REFERRED: 'أحيلت',
};

/** Small inline chart of the term averages, oldest to newest (right to left in RTL). */
function MarkTrend({ points }: { points: Array<{ term: string; average: number }> }) {
  if (points.length < 2) return null;
  const w = 240;
  const h = 60;
  const x = (i: number) => w - 20 - (i * (w - 40)) / (points.length - 1);
  const y = (v: number) => h - 10 - (Math.min(20, Math.max(0, v)) / 20) * (h - 20);
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(p.average)}`).join(' ');
  return (
    <svg
      width={w}
      height={h}
      role="img"
      aria-label={`تطور المعدل: ${points.map((p) => `${p.term} ${p.average}`).join('، ')}`}
    >
      <line
        x1={0}
        x2={w}
        y1={y(10)}
        y2={y(10)}
        stroke="currentColor"
        strokeOpacity={0.15}
        strokeDasharray="3 3"
      />
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        className="text-emerald-600"
      />
      {points.map((p, i) => (
        <g key={p.term}>
          <circle cx={x(i)} cy={y(p.average)} r={3} className="fill-emerald-600" />
          <text
            x={x(i)}
            y={h - 1}
            fontSize={9}
            textAnchor="middle"
            className="fill-current opacity-60"
          >
            {p.term}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function FollowUpPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [row, setRow] = useState<FollowUpRow | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [status, setStatus] = useState<'RESOLVED' | 'REFERRED'>('RESOLVED');
  const [summary, setSummary] = useState('');

  const load = useCallback(() => {
    apiFetch<FollowUpRow[]>('/follow-ups')
      .then((rows) => setRow(rows.find((r) => r.id === Number(id)) ?? null))
      .catch(() => undefined);
    apiFetch<TimelineEntry[]>(`/follow-ups/${id}/timeline`)
      .then(setTimeline)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'فشل التحميل.'));
  }, [id]);

  useEffect(load, [load]);

  const newInterview = async () => {
    try {
      const iv = await apiFetch<InterviewView>(`/follow-ups/${id}/interviews`, { method: 'POST' });
      router.push(`/casework/interviews/${iv.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'تعذّر إنشاء المقابلة.');
    }
  };

  const close = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(`/follow-ups/${id}/close`, {
        method: 'POST',
        body: JSON.stringify({ status, closeSummary: summary }),
      });
      setClosing(false);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر الإغلاق.');
    }
  };

  const trend = timeline
    .filter((e): e is Extract<TimelineEntry, { kind: 'TERM_AVERAGE' }> => e.kind === 'TERM_AVERAGE')
    .map((e) => ({ term: e.term, average: e.average }))
    .sort((a, b) => a.term.localeCompare(b.term));

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">{row?.titleAr ?? 'متابعة'}</h1>
          {row && (
            <p className="text-sm text-muted-foreground mt-1">
              {row.studentName} · فُتحت {row.openedOn}
              {row.stale && (
                <span className="ms-2 px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-xs">
                  متوقفة
                </span>
              )}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {row?.status === 'OPEN' && (
            <>
              <button
                type="button"
                onClick={newInterview}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
              >
                مقابلة جديدة
              </button>
              <button
                type="button"
                onClick={() => setClosing(true)}
                className="px-4 py-2 border rounded-md text-sm hover:bg-muted"
              >
                إغلاق المتابعة
              </button>
            </>
          )}
          <Link
            href="/casework/follow-ups"
            className="px-4 py-2 border rounded-md text-sm hover:bg-muted"
          >
            المتابعات
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md text-sm border bg-destructive/10 text-destructive">
          {error}
        </div>
      )}

      {closing && (
        <form
          onSubmit={close}
          role="dialog"
          aria-modal="true"
          className="p-4 border rounded-lg bg-card space-y-3"
        >
          <h2 className="font-bold">إغلاق المتابعة</h2>
          <fieldset className="flex gap-4 text-sm">
            <label className="flex items-center gap-1">
              <input
                type="radio"
                checked={status === 'RESOLVED'}
                onChange={() => setStatus('RESOLVED')}
              />{' '}
              حُلّت
            </label>
            <label className="flex items-center gap-1">
              <input
                type="radio"
                checked={status === 'REFERRED'}
                onChange={() => setStatus('REFERRED')}
              />{' '}
              أحيلت
            </label>
          </fieldset>
          <label className="block text-sm">
            ملخص الإغلاق (10 أحرف على الأقل)
            <textarea
              required
              minLength={10}
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="block w-full mt-1 border rounded p-2 bg-background"
            />
          </label>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setClosing(false)}
              className="px-3 py-1.5 border rounded text-sm"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 bg-primary text-primary-foreground rounded text-sm"
            >
              تأكيد الإغلاق
            </button>
          </div>
        </form>
      )}

      {trend.length >= 2 && (
        <div className="p-4 border rounded-lg bg-card">
          <h2 className="text-sm font-semibold mb-2">تطور المعدل الفصلي</h2>
          <MarkTrend points={trend} />
        </div>
      )}

      <ol className="relative border-s ms-3 space-y-4">
        {timeline.map((e, i) => (
          <li key={i} className="ms-4">
            <span
              className="absolute -start-1.5 mt-1.5 h-3 w-3 rounded-full bg-muted-foreground/40"
              aria-hidden
            />
            <div className="text-xs text-muted-foreground">{e.date ?? '—'}</div>
            {e.kind === 'OPENED' && <div>فُتحت المتابعة: {e.titleAr}</div>}
            {e.kind === 'CLOSED' && (
              <div>
                أُغلقت ({e.status === 'RESOLVED' ? 'حُلّت' : 'أحيلت'}): {e.summary}
              </div>
            )}
            {e.kind === 'INTERVIEW' && (
              <Link href={`/casework/interviews/${e.interviewId}`} className="hover:underline">
                مقابلة رقم {e.number}
                {e.diagnosisTitle && ` — ${e.diagnosisTitle}`}
                {e.outcome && ` (${OUTCOME_AR[e.outcome] ?? e.outcome})`}
              </Link>
            )}
            {e.kind === 'TERM_AVERAGE' && (
              <div>
                معدل الفصل {e.term}: <span className="font-mono">{e.average.toFixed(2)}</span>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
