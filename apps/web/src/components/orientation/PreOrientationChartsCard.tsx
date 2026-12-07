'use client';

import { Info } from 'lucide-react';
import type { PreOrientationResult } from '@oriachad/shared';
import { formatPercentAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';

interface PreOrientationChartsCardProps {
  result: PreOrientationResult;
}

const STREAM_BAR_COLORS = [
  'bg-emerald-500',
  'bg-[#1E293B]',
  'bg-sky-500',
  'bg-teal-500',
  'bg-amber-500',
  'bg-violet-500',
];

/** Visual charts for pre-orientation stream placement, student statuses, and seat coverage. */
export function PreOrientationChartsCard({ result }: PreOrientationChartsCardProps) {
  const sc = result.statusCounts;
  const total = sc.total || result.students.length;
  if (total === 0) return null;

  const placedPct = sc.CANDIDATE > 0 ? Math.round((sc.placed / sc.CANDIDATE) * 1000) / 10 : 0;
  const candidatePct = Math.round((sc.CANDIDATE / total) * 100);
  const incompleteCount = sc.NO_WISHES + sc.INCOMPLETE + sc.NO_STREAM_WISH;
  const incompletePct = Math.round((incompleteCount / total) * 100);
  const repeatLeaveCount = sc.EXPECTED_REPEAT + sc.EXPECTED_LEAVE;
  const repeatLeavePct = Math.max(0, 100 - candidatePct - incompletePct);

  const streamBars = [...result.streams]
    .sort((a, b) => b.totalAdmitted - a.totalAdmitted || b.seats - a.seats)
    .slice(0, 6);
  const maxStreamCount = Math.max(1, ...streamBars.map((s) => Math.max(s.totalAdmitted, s.seats)));

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">توزيع التلاميذ حسب الشعب والمسارات</h3>
              <p className="text-xs text-slate-500">
                الموزّعون على المقاعد ({sc.placed} من أصل {sc.CANDIDATE} مترشحًا)
              </p>
            </div>
            <span className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 tabular-nums">
              نسبة التوزيع: {formatPercentAr(placedPct)}
            </span>
          </div>

          {streamBars.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">لا توجد شعب مفعّلة في هذا المستوى.</p>
          ) : (
            <div className="space-y-3 pt-1">
              {streamBars.map((stream, idx) => {
                const widthPct = Math.min(100, Math.round((stream.totalAdmitted / maxStreamCount) * 100));
                return (
                  <div key={stream.optionId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">{stream.nameAr}</span>
                      <span className="font-medium text-slate-600 tabular-nums">
                        {stream.totalAdmitted} موزّع · {stream.seats} مقعد
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={cn(
                          'h-full rounded-full transition-[width] duration-300',
                          STREAM_BAR_COLORS[idx % STREAM_BAR_COLORS.length],
                        )}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Info className="size-4 text-slate-500" aria-hidden="true" />
                <span>تغطية التوزيع على المقاعد</span>
              </div>
              <span className="text-xs font-bold text-emerald-700 tabular-nums">
                {formatPercentAr(placedPct)}
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
              <div
                className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
                style={{ width: `${Math.min(100, Math.max(0, placedPct))}%` }}
              />
            </div>

            <p className="text-xs leading-relaxed text-slate-600 tabular-nums">
              تم توزيع {sc.placed} تلميذًا، وبقي {sc.waiting} في قائمة الانتظار من أصل {sc.CANDIDATE} مترشحًا.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-3">
            <div className="text-xs font-bold text-slate-800">
              توزيع وضعيات التلاميذ (إجمالي: {total})
            </div>

            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200/70">
              <div
                className="h-full bg-emerald-500 transition-[width] duration-300"
                style={{ width: `${candidatePct}%` }}
              />
              <div
                className="h-full bg-amber-500 transition-[width] duration-300"
                style={{ width: `${incompletePct}%` }}
              />
              <div
                className="h-full bg-rose-500 transition-[width] duration-300"
                style={{ width: `${repeatLeavePct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
                مترشحون: {sc.CANDIDATE}
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-700">
                <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" />
                ملف ناقص: {incompleteCount}
              </span>
              <span className="inline-flex items-center gap-1.5 text-rose-700">
                <span className="size-2 rounded-full bg-rose-500" aria-hidden="true" />
                إعادة/مغادرة: {repeatLeaveCount}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
