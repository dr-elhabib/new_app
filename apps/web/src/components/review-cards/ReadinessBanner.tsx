'use client';

import type { ReviewCardReadinessView } from '@oriachad/shared';
import { AlertTriangle, CheckCircle2, Users } from 'lucide-react';

export function ReadinessBanner({ readiness }: { readiness: ReviewCardReadinessView | null }) {
  if (!readiness) return null;

  return (
    <div
      className={
        readiness.ready
          ? 'rounded-2xl border border-emerald-200/90 bg-emerald-50/70 px-4 py-3 text-sm shadow-xs'
          : 'rounded-2xl border border-amber-200/90 bg-amber-50/80 px-4 py-3 text-sm shadow-xs'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={
              readiness.ready
                ? 'flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700'
                : 'flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700'
            }
          >
            {readiness.ready ? (
              <CheckCircle2 className="size-5" />
            ) : (
              <AlertTriangle className="size-5" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-900">
                {readiness.ready ? 'جاهز للتوليد' : 'تنبيهات الجاهزية قبل التوليد'}
              </span>
              {readiness.effectiveStudyDays !== null && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                  متبقي {readiness.effectiveStudyDays} يوماً فعلياً
                </span>
              )}
              {readiness.holidayDays > 0 && (
                <span className="text-xs text-slate-500">
                  (بعد استثناء {readiness.holidayDays} يوم عطلة)
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              الفصل المرجعي: {readiness.referenceTerm}
              {readiness.examStartsOn ? ` · بداية الامتحانات: ${readiness.examStartsOn}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700">
            <Users className="size-3.5 text-slate-500" />
            {readiness.studentsWithGradesCount} تلميذاً لديهم علامات
          </span>
          {readiness.studentsWithoutGradesCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 font-medium text-amber-800">
              <AlertTriangle className="size-3.5" />
              {readiness.studentsWithoutGradesCount} تلميذاً بدون علامات
            </span>
          )}
        </div>
      </div>

      {readiness.warnings.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 ps-12 text-xs text-amber-900">
          {readiness.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
