'use client';

import type { GradeProgressSummary, Term } from '@oriachad/shared';
import { ArrowLeft, ClipboardCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { gradesService } from '@/services/grades.service';
import { cn } from '@/lib/utils';

const TERMS: Array<{ value: Term; labelAr: string }> = [
  { value: 'T1', labelAr: 'الفصل الأول' },
  { value: 'T2', labelAr: 'الفصل الثاني' },
  { value: 'T3', labelAr: 'الفصل الثالث' },
];

export function TermGradeProgressCard({
  gradeProgress,
}: {
  gradeProgress: GradeProgressSummary | null;
}) {
  const defaultTerm: Term = gradeProgress?.term ?? 'T1';
  const [selectedTerm, setSelectedTerm] = useState<Term>(defaultTerm);
  const [overrides, setOverrides] = useState<Partial<Record<Term, GradeProgressSummary>>>({});
  const [loadingTerm, setLoadingTerm] = useState<Term | null>(null);

  const activeProgress: GradeProgressSummary | null =
    selectedTerm === gradeProgress?.term
      ? gradeProgress
      : (overrides[selectedTerm] ?? null);

  async function handleSelectTerm(term: Term) {
    setSelectedTerm(term);
    if (term === gradeProgress?.term || overrides[term]) return;
    setLoadingTerm(term);
    try {
      const res = await gradesService.completeness({ term });
      const classesList = Array.isArray(res?.classes) ? res.classes : [];
      const total = classesList.reduce((n, c) => n + c.subjectsTotal, 0);
      const done = classesList.reduce((n, c) => n + c.subjectsComplete, 0);
      const classesDone = classesList.filter(
        (c) => c.subjectsTotal > 0 && c.subjectsComplete >= c.subjectsTotal,
      ).length;
      setOverrides((prev) => ({
        ...prev,
        [term]: {
          term,
          percent: total > 0 ? Math.round((done / total) * 100) : 0,
          locked: Boolean(res?.locked),
          classesDone,
          classesTotal: classesList.length,
        },
      }));
    } catch {
      // Keep graceful empty/fallback state on error
    } finally {
      setLoadingTerm(null);
    }
  }

  const termLabel = TERMS.find((t) => t.value === selectedTerm)?.labelAr ?? 'الفصل الأول';
  const percent = activeProgress?.percent ?? 0;
  const classesDone = activeProgress?.classesDone;
  const classesTotal = activeProgress?.classesTotal;
  const hasClassCounts =
    typeof classesDone === 'number' && typeof classesTotal === 'number';
  const remaining = hasClassCounts ? Math.max(0, classesTotal - classesDone) : null;

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <ClipboardCheck className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-sm font-bold text-foreground">
              اكتمال النقاط واعتماد الفصل
            </h2>
            <p className="text-xs text-muted-foreground">
              {!gradeProgress && !activeProgress
                ? 'لا توجد فصول دراسية بعد'
                : hasClassCounts
                  ? `تم رصد ${classesDone} من أصل ${classesTotal} أقسام لـ ${termLabel}`
                  : `${termLabel}${activeProgress?.locked ? ' • معتمد ومقفل' : ''}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="اختيار الفصل الدراسي"
            className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5"
          >
            {TERMS.map((t) => {
              const active = selectedTerm === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectTerm(t.value)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                    active
                      ? 'bg-background font-semibold text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t.labelAr}
                </button>
              );
            })}
          </div>

          <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 rounded-lg text-xs">
            <Link href="/data/grades">
              <span>لوحة النقاط</span>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-foreground">
            {loadingTerm === selectedTerm ? (
              'جاري التحميل…'
            ) : (
              <>
                <span className="tabular-nums">{percent}%</span> مكتمل
              </>
            )}
          </span>
          {remaining !== null && (
            <span className="text-muted-foreground tabular-nums">
              {activeProgress?.locked
                ? 'معتمد ومقفل'
                : remaining === 0
                  ? 'جميع الأقسام مرصودة'
                  : `متبقي ${remaining} أقسام للاستيراد أو الرصد`}
            </span>
          )}
        </div>
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="اكتمال النقاط"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={cn(
              'h-full rounded-full transition-[width] duration-300',
              percent === 100 ? 'bg-emerald-600' : 'bg-primary',
            )}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    </section>
  );
}
