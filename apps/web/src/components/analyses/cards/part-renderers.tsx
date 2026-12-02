import React from 'react';
import {
  type AggregatedGradesData,
  type CardPart,
  type CaseworkSummaryPartData,
  type PastSchoolingPartData,
  type StudentGradesData,
  type SubjectGradesData,
  TERM_KEY_AR,
  type TermResultsPartData,
} from '@oriachad/shared';
import { formatAverageAr, formatDeltaAr, formatPercentAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';
import { CardSection } from './CardSection';
import { GradeBandTable } from './GradeBandTable';
import { StatTile } from './StatTile';

function formatNumber(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '-';
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, '');
}

/** Renders the GRADES card part for student, subject, or aggregated scopes. */
export function renderGradesPart(data: unknown): React.ReactNode {
  if (!data || typeof data !== 'object') return null;

  // Student scope
  if ('generalAverage' in data && 'subjects' in data && !('totalStudents' in data)) {
    const sData = data as StudentGradesData;
    return (
      <div className="space-y-4">
        <StatTile
          label="المعدل العام"
          value={formatNumber(sData.generalAverage)}
          accent
          className="inline-block min-w-[160px]"
        />

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-start text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/60 text-muted-foreground">
                <th className="py-2.5 px-3 text-start font-semibold">المادة</th>
                <th className="py-2.5 px-3 text-center font-semibold">الفصل 1</th>
                <th className="py-2.5 px-3 text-center font-semibold">الفصل 2</th>
                <th className="py-2.5 px-3 text-center font-semibold">الفصل 3</th>
                <th className="py-2.5 px-3 text-center font-semibold">المعدل السنوي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {sData.subjects.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-muted-foreground">
                    لا توجد علامات مسجلة لهذا التلميذ
                  </td>
                </tr>
              ) : (
                sData.subjects.map((s) => {
                  const below = s.average !== null && s.average !== undefined && s.average < 10;
                  return (
                    <tr key={s.subjectCode} className="hover:bg-muted/30 transition-colors">
                      <td className="py-2 px-3 font-medium text-foreground">{s.nameAr || s.subjectCode}</td>
                      <td className="py-2 px-3 text-center tabular-nums">{formatNumber(s.marks?.T1)}</td>
                      <td className="py-2 px-3 text-center tabular-nums">{formatNumber(s.marks?.T2)}</td>
                      <td className="py-2 px-3 text-center tabular-nums">{formatNumber(s.marks?.T3)}</td>
                      <td
                        className={cn(
                          'py-2 px-3 text-center font-semibold tabular-nums',
                          below && 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
                        )}
                      >
                        {formatNumber(s.average)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Aggregated scope (Class, Level, Specialty, Establishment) or Subject scope
  if ('subjects' in data || 'classes' in data) {
    return <GradeBandTable data={data as AggregatedGradesData | SubjectGradesData} />;
  }

  return null;
}

/** Renders the PAST_SCHOOLING card part (findings and why). */
export function renderPastSchoolingPart(data: unknown): React.ReactNode {
  if (!data || typeof data !== 'object') return null;
  const pData = data as PastSchoolingPartData;
  const findings = pData.findings ?? [];

  if (findings.length === 0) {
    return (
      <div className="py-6 text-center text-xs sm:text-sm text-muted-foreground">
        لا توجد ملاحظات أو تشخيصات مسجلة للمسار السابق
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {findings.map((f, idx) => (
        <div
          key={idx}
          className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 sm:p-4 text-start space-y-1"
        >
          <div className="font-semibold text-sm sm:text-base text-amber-900 dark:text-amber-200">
            {f.diagnosisTitleAr}
          </div>
          {f.whyAr && (
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {f.whyAr}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

/** Renders the CASEWORK_SUMMARY card part (interviews and follow-ups summary). */
export function renderCaseworkSummaryPart(data: unknown): React.ReactNode {
  if (!data || typeof data !== 'object') return null;
  const s = data as CaseworkSummaryPartData;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-foreground">المقابلات الإرشادية</span>
          <StatTile label="الإجمالي" value={s.interviewsTotal} accent className="min-w-[84px] py-1.5 px-3" />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700 tabular-nums">
            منجزة: {s.interviewsDone}
          </span>
          <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 font-medium text-sky-700 tabular-nums">
            جارية: {s.interviewsInProgress}
          </span>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-medium text-amber-700 tabular-nums">
            مبرمجة: {s.interviewsScheduled}
          </span>
          <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600 tabular-nums">
            ملغاة: {s.interviewsCancelled}
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-foreground">حالات المتابعة</span>
          <StatTile label="الإجمالي" value={s.followUpsTotal} accent className="min-w-[84px] py-1.5 px-3" />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 font-medium text-sky-700 tabular-nums">
            مفتوحة: {s.followUpsOpen}
          </span>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700 tabular-nums">
            محلولة: {s.followUpsResolved}
          </span>
          <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 font-medium text-violet-700 tabular-nums">
            محوّلة: {s.followUpsReferred}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Renders the TERM_RESULTS card part: one row per saved term of the term analysis. */
export function renderTermResultsPart(data: unknown): React.ReactNode {
  if (!data || typeof data !== 'object') return null;
  const rows = (data as TermResultsPartData).rows ?? [];
  if (rows.length === 0) {
    return <div className="py-6 text-center text-xs text-muted-foreground">لا توجد نتائج فصلية محفوظة.</div>;
  }
  return (
    <table className="w-full text-xs text-start">
      <thead className="text-muted-foreground">
        <tr>
          {['الفصل', 'المعدل', 'نسبة النجاح', 'الرتبة', 'التطور'].map((h) => (
            <th key={h} scope="col" className="px-2 py-1.5 text-start font-semibold">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.map((r) => (
          <tr key={r.term}>
            <th scope="row" className="px-2 py-1.5 text-start font-semibold">
              {TERM_KEY_AR[r.term]}
            </th>
            <td className="px-2 py-1.5 tabular-nums">{formatAverageAr(r.average)}</td>
            <td className="px-2 py-1.5 tabular-nums">{r.passRate === null ? '—' : formatPercentAr(r.passRate)}</td>
            <td className="px-2 py-1.5 tabular-nums">{r.rank ?? '—'}</td>
            <td className="px-2 py-1.5 tabular-nums">{formatDeltaAr(r.progress)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Registry mapping part key to renderer function. */
export const CARD_PART_RENDERERS: Record<string, (data: unknown) => React.ReactNode> = {
  CASEWORK_SUMMARY: renderCaseworkSummaryPart,
  GRADES: renderGradesPart,
  PAST_SCHOOLING: renderPastSchoolingPart,
  TERM_RESULTS: renderTermResultsPart,
};

/** Display title per part key, overriding the stored one (the grades card reflects last year's results). */
const CARD_PART_TITLES_AR: Record<string, string> = {
  GRADES: 'الماضي الدراسي',
};

/**
 * Renders an ordered list of card parts, skipping unknown keys.
 * Each recognized part is wrapped in a CardSection with the part's titleAr.
 */
export function renderParts(parts: CardPart[] | undefined | null): React.ReactNode {
  if (!parts || parts.length === 0) return null;

  const renderedElements = parts
    .map((part) => {
      const renderer = CARD_PART_RENDERERS[part.key];
      if (!renderer) return null;
      const content = renderer(part.data);
      if (content === null || content === undefined) return null;
      return (
        <CardSection key={`${part.key}-${part.order}`} title={CARD_PART_TITLES_AR[part.key] ?? part.titleAr}>
          {content}
        </CardSection>
      );
    })
    .filter(Boolean);

  if (renderedElements.length === 0) return null;

  return <div className="space-y-6">{renderedElements}</div>;
}
