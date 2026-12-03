import Link from 'next/link';
import { ArrowLeft, Info } from 'lucide-react';
import { GRADE_BANDS, type BandKey, type TermAnalysisResult } from '@oriachad/shared';
import { formatAverageAr, formatPercentAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';

const BAND_LABEL_AR: Record<BandKey, string> = {
  '18_20': 'ممتاز (18 – 20)',
  '16_18': 'جيد جدًا (16 – 17.99)',
  '14_16': 'جيد (14 – 15.99)',
  '12_14': 'قريب من الجيد (12 – 13.99)',
  '10_12': 'مقبول (10 – 11.99)',
  lt_10: 'دون المعدل (أقل من 10)',
};

const BAND_BAR_COLOR: Record<BandKey, string> = {
  '18_20': 'bg-emerald-600',
  '16_18': 'bg-emerald-500',
  '14_16': 'bg-teal-500',
  '12_14': 'bg-[#1E293B]',
  '10_12': 'bg-amber-500',
  lt_10: 'bg-rose-500',
};

/** Visual breakdown of grade bands, calculation coverage, and gender distribution. */
export function DistributionOverviewCard({
  result,
  levelFilter = 'ALL',
}: {
  result: TermAnalysisResult;
  levelFilter?: string;
}) {
  const e = result.establishment;
  const total = e.headcount;
  const coveredPct = total > 0 ? Math.round((e.withAverage / total) * 1000) / 10 : 0;
  const maleCount = e.byGender.M.headcount;
  const femaleCount = e.byGender.F.headcount;
  const malePct = total > 0 ? Math.round((maleCount / total) * 100) : 0;
  const femalePct = total > 0 ? Math.round((femaleCount / total) * 100) : 0;
  const showGender = levelFilter === 'ALL';
  const bandsOrdered = [...GRADE_BANDS].reverse();

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Grade bands distribution */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">توزيع التلاميذ حسب فئات المعدل</h3>
              <p className="text-xs text-slate-500">
                بناءً على التلاميذ ذوي المعدلات المحسوبة ({e.withAverage} تلميذًا)
              </p>
            </div>
            <span className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800">
              عتبة النجاح: 10.00
            </span>
          </div>

          <div className="space-y-3 pt-1">
            {bandsOrdered.map((band) => {
              const cell = e.bands[band.key] ?? { count: 0, pct: 0 };
              const widthPct = Math.min(100, Math.max(0, cell.pct));
              return (
                <div key={band.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{BAND_LABEL_AR[band.key]}</span>
                    <span className="font-medium text-slate-600 tabular-nums">
                      {cell.count} تلميذ ({Math.round(cell.pct)}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn('h-full rounded-full transition-[width] duration-300', BAND_BAR_COLOR[band.key])}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Coverage & Gender cards */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Info className="size-4 text-slate-500" aria-hidden="true" />
                <span>نطاق تغطية الحساب الحالي</span>
              </div>
              <span className="text-xs font-bold text-rose-600 tabular-nums">
                {formatPercentAr(coveredPct)}
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
              <div
                className="h-full rounded-full bg-amber-500 transition-[width] duration-300"
                style={{ width: `${Math.min(100, Math.max(0, coveredPct))}%` }}
              />
            </div>

            <p className="text-xs leading-relaxed text-slate-600">
              تم احتساب معدل المؤسسة ({formatAverageAr(e.average)}) ونسبة النجاح (
              {e.passRate === null ? '—' : formatPercentAr(e.passRate)}) من أصل {e.withAverage} تلميذًا من أصل{' '}
              {e.headcount}.
            </p>

            {e.withAverage < e.headcount && (
              <Link
                href="/data/grades"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <span>استكمال نقاط الأقسام الناقصة</span>
                <ArrowLeft className="size-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>

          {showGender && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-3">
              <div className="text-xs font-bold text-slate-800">
                التوزيع حسب الجنس (إجمالي المسجلين: {total})
              </div>

              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200/70">
                <div
                  className="h-full bg-blue-600 transition-[width] duration-300"
                  style={{ width: `${malePct}%` }}
                />
                <div
                  className="h-full bg-pink-500 transition-[width] duration-300"
                  style={{ width: `${femalePct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 text-blue-700 tabular-nums">
                  <span className="size-2 rounded-full bg-blue-600" aria-hidden="true" />
                  ذكور: {maleCount} ({malePct}%)
                </span>
                <span className="inline-flex items-center gap-1.5 text-pink-600 tabular-nums">
                  <span className="size-2 rounded-full bg-pink-500" aria-hidden="true" />
                  إناث: {femaleCount} ({femalePct}%)
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
