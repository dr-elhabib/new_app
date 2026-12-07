'use client';

import Link from 'next/link';
import { ArrowLeft, Info } from 'lucide-react';
import {
  type PastSchoolingResponse,
  RULE_TARGET_AR,
  type RuleTarget,
} from '@oriachad/shared';
import { formatPercentAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';

const TARGET_ORDER: RuleTarget[] = ['STUDENT', 'CLASS', 'LEVEL', 'STREAM', 'SUBJECT', 'PROFESSOR'];

const TARGET_BAR_COLOR: Record<RuleTarget, string> = {
  STUDENT: 'bg-emerald-500',
  CLASS: 'bg-[#1E293B]',
  LEVEL: 'bg-sky-500',
  STREAM: 'bg-teal-500',
  SUBJECT: 'bg-amber-500',
  PROFESSOR: 'bg-violet-500',
};

interface PastSchoolingDistributionCardProps {
  result: NonNullable<PastSchoolingResponse['result']>;
  matchedStudents: number;
}

/** Visual breakdown of past-schooling findings by target type and data coverage. */
export function PastSchoolingDistributionCard({
  result,
  matchedStudents,
}: PastSchoolingDistributionCardProps) {
  const totalFindings = result.findings.length;
  const countByTarget = new Map<RuleTarget, number>();
  for (const f of result.findings) {
    countByTarget.set(f.target.kind, (countByTarget.get(f.target.kind) ?? 0) + 1);
  }

  const missingCount = result.noData.studentIds.length;
  const totalEstimate = matchedStudents + missingCount;
  const coveragePct =
    totalEstimate > 0 ? Math.round((matchedStudents / totalEstimate) * 1000) / 10 : 100;

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">توزيع المؤشرات حسب الفئة المستهدفة</h3>
              <p className="text-xs text-slate-500">
                إجمالي المؤشرات المستخرجة: {totalFindings} مؤشرًا عبر {result.byDiagnosis.length} تشخيصات
              </p>
            </div>
            <span className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 tabular-nums">
              أفواج مقترحة: {result.proposedGroups.length}
            </span>
          </div>

          <div className="space-y-3 pt-1">
            {TARGET_ORDER.map((target) => {
              const count = countByTarget.get(target) ?? 0;
              const pct = totalFindings > 0 ? (count / totalFindings) * 100 : 0;
              return (
                <div key={target} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{RULE_TARGET_AR[target]}</span>
                    <span className="font-medium text-slate-600 tabular-nums">
                      {count} ({Math.round(pct)}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn(
                        'h-full rounded-full transition-[width] duration-300',
                        TARGET_BAR_COLOR[target],
                      )}
                      style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Info className="size-4 text-slate-500" aria-hidden="true" />
                <span>تغطية بيانات السنة الماضية</span>
              </div>
              <span className="text-xs font-bold text-emerald-700 tabular-nums">
                {formatPercentAr(coveragePct)}
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
              <div
                className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
                style={{ width: `${Math.min(100, Math.max(0, coveragePct))}%` }}
              />
            </div>

            <p className="text-xs leading-relaxed text-slate-600">
              {missingCount > 0
                ? `يوجد ${missingCount} تلميذًا بدون نتائج مسجلة للسنة الدراسية السابقة.`
                : 'بيانات السنة الدراسية السابقة مكتملة للتلاميذ المعنيين.'}
            </p>

            {missingCount > 0 && (
              <Link
                href="/data/grades"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <span>استكمال نقاط السنة السابقة</span>
                <ArrowLeft className="size-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5">
            <div className="text-xs font-bold text-slate-800">
              أبرز التشخيصات المسجلة ({result.byDiagnosis.length})
            </div>
            {result.byDiagnosis.length === 0 ? (
              <p className="text-xs text-slate-500">لا توجد تشخيصات مفعّلة.</p>
            ) : (
              <div className="space-y-2">
                {[...result.byDiagnosis]
                  .sort((a, b) => b.students.length - a.students.length)
                  .slice(0, 4)
                  .map((group) => {
                    const count = group.students.length;
                    const pct = matchedStudents > 0 ? Math.round((count / matchedStudents) * 100) : 0;
                    return (
                      <div key={group.diagnosis.id} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-slate-700">{group.diagnosis.titleAr}</span>
                          <span className="text-slate-600 tabular-nums">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                          <div
                            className="h-full rounded-full bg-violet-500 transition-[width] duration-300"
                            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
