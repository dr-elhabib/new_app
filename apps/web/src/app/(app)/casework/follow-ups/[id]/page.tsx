'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import type { FollowUpRow, InterviewView, TimelineEntry } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooSheet } from '@/components/odoo/OdooSheet';
import { Chatter, type ChatterActivity } from '@/components/odoo/Chatter';
import { OdooStatusbar, type OdooStatusbarStage } from '@/components/odoo/inputs';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { Label } from '@/components/ui/label';
import { apiFetch } from '@/lib/api';

const OUTCOME_AR: Record<string, string> = {
  RESOLVED: 'حُلّت',
  CONTINUE: 'تستمر',
  REFERRED: 'أحيلت',
};

const STAGES: OdooStatusbarStage[] = [
  { value: 'OPEN', label: 'مفتوحة' },
  { value: 'RESOLVED', label: 'حُلّت' },
  { value: 'REFERRED', label: 'أحيلت' },
];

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

export default function FollowUpDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [row, setRow] = useState<FollowUpRow | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [status, setStatus] = useState<'RESOLVED' | 'REFERRED'>('RESOLVED');
  const [summary, setSummary] = useState('');

  const load = useCallback(() => {
    const handleResponse = (res: unknown) => {
      const list = Array.isArray(res) ? res : ((res as { items?: FollowUpRow[] })?.items ?? []);
      return list.find((r: FollowUpRow) => r.id === Number(id)) ?? null;
    };

    apiFetch<unknown>('/follow-ups')
      .then((res) => {
        const found = handleResponse(res);
        if (found) {
          setRow(found);
        } else {
          apiFetch<unknown>('/follow-ups?limit=100')
            .then((r2) => setRow(handleResponse(r2)))
            .catch(() => undefined);
        }
      })
      .catch(() => {
        apiFetch<unknown>('/follow-ups?limit=100')
          .then((r2) => setRow(handleResponse(r2)))
          .catch(() => undefined);
      });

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

  const handleCloseConfirm = async () => {
    try {
      await apiFetch(`/follow-ups/${id}/close`, {
        method: 'POST',
        body: JSON.stringify({ status, closeSummary: summary }),
      });
      setClosing(false);
      setSummary('');
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر الإغلاق.');
    }
  };

  const trend = timeline
    .filter((e): e is Extract<TimelineEntry, { kind: 'TERM_AVERAGE' }> => e.kind === 'TERM_AVERAGE')
    .map((e) => ({ term: e.term, average: e.average }))
    .sort((a, b) => a.term.localeCompare(b.term));

  const chatterActivities: ChatterActivity[] = timeline.map((e, idx) => {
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

  return (
    <div className="space-y-4">
      {/* 1. ControlPanel Header */}
      <ControlPanel
        breadcrumbs={[
          { label: 'المتابعات', href: '/casework/follow-ups' },
          { label: row ? `المتابعة رقم ${row.number}` : 'متابعة' },
        ]}
        primaryAction={
          row?.status === 'OPEN'
            ? {
                label: 'مقابلة جديدة',
                onClick: newInterview,
              }
            : undefined
        }
        secondaryActions={
          row?.status === 'OPEN' ? (
            <button
              type="button"
              onClick={() => setClosing(true)}
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
            >
              إغلاق المتابعة
            </button>
          ) : undefined
        }
      />

      {error && (
        <div className="p-3 rounded-md text-sm border bg-destructive/10 text-destructive">
          {error}
        </div>
      )}

      {/* 2. Main Sheet Container */}
      <OdooSheet
        ribbon={row?.stale ? { text: 'متوقفة / بحاجة تدخل', variant: 'danger' } : undefined}
        headerActions={
          <div className="flex items-center justify-end w-full">
            <OdooStatusbar
              stages={STAGES}
              currentValue={row?.status ?? 'OPEN'}
              className="border-0 shadow-none"
            />
          </div>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-4">
          <div className="lg:col-span-2 space-y-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {row && <span className="text-muted-foreground font-mono text-base font-semibold">#{row.number}</span>}
                <h1 className="text-2xl font-bold text-foreground">
                  {row ? `المتابعة رقم ${row.number}` : 'متابعة'}
                </h1>
              </div>
              {row && (
                <div className="text-sm text-muted-foreground space-y-0.5">
                  <p>
                    {row.kind === 'GROUP' ? (
                      <>المجموعة: <span className="font-medium text-foreground">{row.groupName}</span></>
                    ) : (
                      <>التلميذ:{' '}
                        <Link
                          href={`/students/${row.studentId}`}
                          className="font-medium text-foreground hover:underline"
                        >
                          {row.studentName}
                        </Link>
                      </>
                    )}
                    {row.kind === 'GROUP' && (
                      <span className="ms-2 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-800">جماعية</span>
                    )}
                    {' · '}
                    فُتحت بتاريخ: <span className="tabular-nums">{row.openedOn}</span>
                    {row.closedOn && (
                      <>
                        {' · '}أُغلقت بتاريخ: <span className="tabular-nums">{row.closedOn}</span>
                      </>
                    )}
                  </p>
                  {row.diagnosisTitle && (
                    <p>
                      التشخيص: <span className="font-medium text-foreground">{row.diagnosisTitle}</span>
                    </p>
                  )}
                  {row.description && (
                    <p className="text-xs mt-1">{row.description}</p>
                  )}
                  {row.resourceUrl && (
                    <p className="text-xs mt-1">
                      <a href={row.resourceUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                        مرجع خارجي ←
                      </a>
                    </p>
                  )}
                </div>
              )}
            </div>

            {trend.length >= 2 && (
              <div className="p-4 border rounded-xl bg-card shadow-2xs">
                <h2 className="text-sm font-semibold mb-2 text-foreground">تطور المعدل الفصلي</h2>
                <MarkTrend points={trend} />
              </div>
            )}

            {/* Timeline history list */}
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-foreground">سجل الأحداث المباشر</h2>
              <ol className="relative border-s ms-3 space-y-4">
                {timeline.map((e, i) => (
                  <li key={i} className="ms-4">
                    <span
                      className="absolute -start-1.5 mt-1.5 h-3 w-3 rounded-full bg-muted-foreground/40"
                      aria-hidden
                    />
                    <div className="text-xs text-muted-foreground">{e.date ?? '—'}</div>
                    {e.kind === 'OPENED' && (
                      <div className="text-sm font-medium">فُتحت المتابعة: {e.titleAr}</div>
                    )}
                    {e.kind === 'CLOSED' && (
                      <div className="text-sm">
                        أُغلقت ({e.status === 'RESOLVED' ? 'حُلّت' : 'أحيلت'}): {e.summary}
                      </div>
                    )}
                    {e.kind === 'INTERVIEW' && (
                      <Link
                        href={`/casework/interviews/${e.interviewId}`}
                        className="text-sm text-primary hover:underline font-medium block"
                      >
                        مقابلة رقم {e.number}
                        {e.diagnosisTitle && ` — ${e.diagnosisTitle}`}
                        {e.outcome && ` (${OUTCOME_AR[e.outcome] ?? e.outcome})`}
                      </Link>
                    )}
                    {e.kind === 'TERM_AVERAGE' && (
                      <div className="text-sm">
                        معدل الفصل {e.term}: <span className="font-mono">{e.average.toFixed(2)}</span>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Right sidebar: Chatter activity stream */}
          <div className="lg:col-span-1">
            <Chatter activities={chatterActivities} />
          </div>
        </div>
      </OdooSheet>

      {/* Close Modal Dialog */}
      <OdooConfirmDialog
        open={closing}
        onOpenChange={setClosing}
        title="إغلاق المتابعة"
        description="حدد مآل المتابعة واكتب ملخص الإغلاق لتوثيق الإجراءات."
        confirmLabel="تأكيد الإغلاق"
        confirmDisabled={summary.trim().length < 10}
        onConfirm={handleCloseConfirm}
      >
        <div className="space-y-4 pt-2">
          <div>
            <Label className="text-xs font-semibold">مآل الحالة</Label>
            <div className="flex gap-4 mt-2">
              <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                <input
                  type="radio"
                  name="status"
                  checked={status === 'RESOLVED'}
                  onChange={() => setStatus('RESOLVED')}
                  className="text-primary"
                />
                <span>حُلّت</span>
              </label>
              <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                <input
                  type="radio"
                  name="status"
                  checked={status === 'REFERRED'}
                  onChange={() => setStatus('REFERRED')}
                  className="text-primary"
                />
                <span>أحيلت</span>
              </label>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="close-summary" className="text-xs font-semibold">
              ملخص الإغلاق (10 أحرف على الأقل)
            </Label>
            <textarea
              id="close-summary"
              required
              minLength={10}
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="block w-full rounded-md border border-input bg-background p-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              placeholder="أدخل ملخص الإجراءات والنتائج المحققة…"
            />
          </div>
        </div>
      </OdooConfirmDialog>
    </div>
  );
}
