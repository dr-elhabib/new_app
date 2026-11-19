import React from 'react';
import {
  type AggregatedGradesData,
  type BandKey,
  GRADE_BANDS,
  type SubjectGradesData,
} from '@oriachad/shared';
import { cn } from '@/lib/utils';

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

interface GradeBandTableProps {
  data: AggregatedGradesData | SubjectGradesData;
  className?: string;
}

export function GradeBandTable({ data, className }: GradeBandTableProps) {
  const isSubjectScope = 'classes' in data;

  return (
    <div className={cn('space-y-4', className)}>
      {!isSubjectScope && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-lg border border-border/80 bg-muted/40 p-3 text-center">
            <span className="text-xs text-muted-foreground block">المعدل العام</span>
            <span className="text-xl font-bold text-foreground">
              {formatAvg((data as AggregatedGradesData).overallAverage)}
            </span>
          </div>
          <div className="rounded-lg border border-border/80 bg-muted/40 p-3 text-center">
            <span className="text-xs text-muted-foreground block">العدد الإجمالي</span>
            <span className="text-xl font-bold text-foreground">
              {(data as AggregatedGradesData).totalStudents}
            </span>
          </div>
          <div className="rounded-lg border border-border/80 bg-muted/40 p-3 text-center">
            <span className="text-xs text-muted-foreground block">الحاصلون على المعدل (≥10)</span>
            <span className="text-xl font-bold text-foreground">
              {(data as AggregatedGradesData).achieversCount}
            </span>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full border-collapse text-start text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/60 text-muted-foreground">
              <th className="py-2.5 px-3 text-start font-semibold">
                {isSubjectScope ? 'القسم / المستوى' : 'المادة'}
              </th>
              <th className="py-2.5 px-3 text-center font-semibold">المعدل</th>
              {isSubjectScope && (
                <th className="py-2.5 px-3 text-center font-semibold">عدد التلاميذ</th>
              )}
              {GRADE_BANDS.map((band) => (
                <th
                  key={band.key}
                  className="py-2.5 px-3 text-center font-semibold whitespace-nowrap"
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
                (data as SubjectGradesData).classes.map((c) => (
                  <tr key={c.classId} className="hover:bg-muted/30 transition-colors">
                    <td className="py-2 px-3 font-medium text-foreground">
                      {c.classLabel} <span className="text-xs text-muted-foreground">({c.levelLabel})</span>
                    </td>
                    <td className="py-2 px-3 text-center font-semibold">{formatAvg(c.average)}</td>
                    <td className="py-2 px-3 text-center">{c.studentCount}</td>
                    {GRADE_BANDS.map((b) => {
                      const bandStat = c.bands[b.key] ?? { count: 0, pct: 0 };
                      return (
                        <td key={b.key} className="py-2 px-3 text-center">
                          <span className="font-medium">{bandStat.count}</span>
                          <span className="text-[10px] text-muted-foreground block">
                            {bandStat.pct > 0 ? `${bandStat.pct.toFixed(1)}%` : '0%'}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )
            ) : (data as AggregatedGradesData).subjects.length === 0 ? (
              <tr>
                <td colSpan={GRADE_BANDS.length + 2} className="py-6 text-center text-muted-foreground">
                  لا توجد نتائج مسجلة للمواد
                </td>
              </tr>
            ) : (
              (data as AggregatedGradesData).subjects.map((s) => (
                <tr key={s.subjectCode} className="hover:bg-muted/30 transition-colors">
                  <td className="py-2 px-3 font-medium text-foreground">{s.nameAr || s.subjectCode}</td>
                  <td className="py-2 px-3 text-center font-semibold">{formatAvg(s.subjectAverage)}</td>
                  {GRADE_BANDS.map((b) => {
                    const bandStat = s.bands[b.key] ?? { count: 0, pct: 0 };
                    return (
                      <td key={b.key} className="py-2 px-3 text-center">
                        <span className="font-medium">{bandStat.count}</span>
                        <span className="text-[10px] text-muted-foreground block">
                          {bandStat.pct > 0 ? `${bandStat.pct.toFixed(1)}%` : '0%'}
                        </span>
                      </td>
                    );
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
