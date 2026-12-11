'use client';

import type { ReviewCardReadinessView } from '@oriachad/shared';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';

export function ReadinessBanner({ readiness }: { readiness: ReviewCardReadinessView | null }) {
  if (!readiness) return null;

  return (
    <div
      className={
        readiness.ready
          ? 'rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-sm'
          : 'rounded-lg border border-amber-200 bg-amber-50/80 p-4 text-sm'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-medium">
          {readiness.ready ? (
            <CheckCircle2 className="size-4 text-emerald-600" />
          ) : (
            <AlertTriangle className="size-4 text-amber-600" />
          )}
          <span>
            {readiness.ready
              ? `جاهز للتوليد · متبقي ${readiness.effectiveStudyDays ?? 0} يوماً فعلياً (بعد استثناء ${readiness.holidayDays} يوم عطلة)`
              : 'تنبيهات الجاهزية قبل التوليد'}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>تلاميذ لديهم علامات: {readiness.studentsWithGradesCount}</span>
          {readiness.missingExamDate && (
            <Link href="/establishment/school-years" className="underline text-amber-800">
              ضبط تاريخ الامتحان
            </Link>
          )}
          {readiness.studentsWithGradesCount === 0 && (
            <Link href="/data/grades" className="underline text-amber-800">
              استيراد/حجز النقاط
            </Link>
          )}
        </div>
      </div>
      {readiness.warnings.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 ps-5 text-xs text-amber-900">
          {readiness.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
