import React from 'react';
import {
  type AggregatedGradesData,
  type BandKey,
  formatClassCodeAr,
  GRADE_BANDS,
  type SubjectGradesData,
} from '@oriachad/shared';
import { cn } from '@/lib/utils';
import { StatTile } from './StatTile';

export const BAND_LABELS_AR: Record<BandKey, string> = {
  '18_20': '[18 - 20]',
  '16_18': '[16 - 18[',
  '14_16': '[14 - 16[',
  '12_14': '[12 - 14[',
  '10_12': '[10 - 12[',
  lt_10: 'أقل من 10',
};

function formatAvg(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '-';
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, '');
}

/** Sequential tint by share, so each row reads as a small heatmap of where students land. */
function bandTintClass(pct: number): string {
  if (pct <= 0) return '';
  if (pct < 10) return 'bg-primary/5';
  if (pct < 25) return 'bg-primary/10';
  if (pct < 40) return 'bg-primary/20';
  if (pct < 60) return 'bg-primary/30';
  return 'bg-primary/40';
}

function BandCell({ count, pct }: { count: number; pct: number }) {
  const empty = count === 0;
  return (
    <td className={cn('px-3 py-2 text-center tabular-nums', !empty && bandTintClass(pct))}>
      <span className={cn('font-medium', empty && 'text-muted-foreground/40')}>{count}</span>
      <span className={cn('block text-[10px]', empty ? 'text-muted-foreground/30' : 'text-muted-foreground')}>
        {pct > 0 ? `${pct.toFixed(1)}%` : '0%'}
      </span>
    </td>
  );
}

interface GradeBandTableProps {
  data: AggregatedGradesData | SubjectGradesData;
  className?: string;
}

export function GradeBandTable({ data, className }: GradeBandTableProps) {
  const isSubjectScope = 'classes' in data;

  const subjectSummary = isSubjectScope
    ? (() => {
        const rows = (data as SubjectGradesData).classes;
        const scored = rows.filter((c) => c.average !== null && c.studentCount > 0);
        const scoredStudents = scored.reduce((a, c) => a + c.studentCount, 0);
        const average =
          scoredStudents > 0
            ? scored.reduce((a, c) => a + (c.average as number) * c.studentCount, 0) / scoredStudents
            : null;
        return {
          average,
          classesWithData: rows.filter((c) => c.studentCount > 0).length,
          totalStudents: rows.reduce((a, c) => a + c.studentCount, 0),
        };
      })()
    : null;

  return (
    <div className={cn('space-y-4', className)}>
      {!isSubjectScope && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile
            label="المعدل العام"
            value={formatAvg((data as AggregatedGradesData).overallAverage)}
            accent
          />
          <StatTile label="العدد الإجمالي" value={(data as AggregatedGradesData).totalStudents} />
          <StatTile
            label="الحاصلون على المعدل (≥10)"
            value={(data as AggregatedGradesData).achieversCount}
          />
        </div>
      )}

      {subjectSummary && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile label="معدل المادة" value={formatAvg(subjectSummary.average)} accent />
          <StatTile label="الأقسام المعنية" value={subjectSummary.classesWithData} />
          <StatTile label="إجمالي التلاميذ" value={subjectSummary.totalStudents} />
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full border-collapse text-start text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/60 text-muted-foreground">
              <th className="px-3 py-2.5 text-start font-semibold">
                {isSubjectScope ? 'القسم / المستوى' : 'المادة'}
              </th>
              <th className="px-3 py-2.5 text-center font-semibold">المعدل</th>
              {isSubjectScope && (
                <th className="px-3 py-2.5 text-center font-semibold">عدد التلاميذ</th>
              )}
              {GRADE_BANDS.map((band) => (
                <th
                  key={band.key}
                  className="whitespace-nowrap px-3 py-2.5 text-center font-semibold"
                  title={`${band.min} - ${band.max}`}
                >
                  {BAND_LABELS_AR[band.key]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {isSubjectScope ? (
              (data as SubjectGradesData).classes.length === 0 ? (
                <tr>
                  <td colSpan={GRADE_BANDS.length + 3} className="py-6 text-center text-muted-foreground">
                    لا توجد معطيات للأقسام في هذه المادة
                  </td>
                </tr>
              ) : (
                (data as SubjectGradesData).classes.map((c) => {
                  const empty = c.studentCount === 0;
                  return (
                    <tr
                      key={c.classId}
                      className={cn('transition-colors hover:bg-muted/30', empty && 'text-muted-foreground/60')}
                    >
                      <td className="px-3 py-2 font-medium">{formatClassCodeAr(c.classLabel)}</td>
                      <td className="px-3 py-2 text-center font-semibold tabular-nums">
                        {formatAvg(c.average)}
                      </td>
                      <td className="px-3 py-2 text-center tabular-nums">{c.studentCount}</td>
                      {GRADE_BANDS.map((b) => {
                        const bandStat = c.bands[b.key] ?? { count: 0, pct: 0 };
                        return <BandCell key={b.key} count={bandStat.count} pct={bandStat.pct} />;
                      })}
                    </tr>
                  );
                })
              )
            ) : (data as AggregatedGradesData).subjects.length === 0 ? (
              <tr>
                <td colSpan={GRADE_BANDS.length + 2} className="py-6 text-center text-muted-foreground">
                  لا توجد نتائج مسجلة للمواد
                </td>
              </tr>
            ) : (
              (data as AggregatedGradesData).subjects.map((s) => (
                <tr key={s.subjectCode} className="transition-colors hover:bg-muted/30">
                  <td className="px-3 py-2 font-medium text-foreground">{s.nameAr || s.subjectCode}</td>
                  <td className="px-3 py-2 text-center font-semibold tabular-nums">
                    {formatAvg(s.subjectAverage)}
                  </td>
                  {GRADE_BANDS.map((b) => {
                    const bandStat = s.bands[b.key] ?? { count: 0, pct: 0 };
                    return <BandCell key={b.key} count={bandStat.count} pct={bandStat.pct} />;
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
