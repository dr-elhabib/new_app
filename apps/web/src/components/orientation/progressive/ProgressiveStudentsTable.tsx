'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, Search } from 'lucide-react';
import {
  type Finding,
  formatClassCodeAr,
  type OrientationStation,
  PROGRESSIVE_COMPATIBILITY_AR,
  PROGRESSIVE_STATUS_AR,
  type ProgressiveStudentRow,
  type ProgressiveWishCompatibility,
} from '@oriachad/shared';
import { formatAverageAr, formatDeltaAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';
import { noProposalReasonAr } from './counselor-hints';

interface ProgressiveStudentsTableProps {
  station: OrientationStation;
  students: ProgressiveStudentRow[];
  findings: Finding[];
  onSelectStudent: (student: ProgressiveStudentRow) => void;
}

const COMPATIBILITY_BADGE: Record<ProgressiveWishCompatibility, string> = {
  FULL: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  PARTIAL: 'border-amber-200 bg-amber-50 text-amber-800',
  NONE: 'border-rose-200 bg-rose-50 text-rose-700',
};

/** Searchable, filterable table of all students with all ranked wishes and profile thresholds. */
export function ProgressiveStudentsTable({
  station,
  students,
  findings,
  onSelectStudent,
}: ProgressiveStudentsTableProps) {
  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const findingCountByStudent = useMemo(() => {
    const counts = new Map<number, number>();
    for (const f of findings) {
      if (f.target.kind !== 'STUDENT') continue;
      const id = Number(f.target.id);
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  }, [findings]);

  const classOptions = useMemo(
    () => [...new Set(students.map((s) => s.classCode))].sort((a, b) => a.localeCompare(b, 'ar')),
    [students],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter !== 'ALL' && s.classCode !== classFilter) return false;
      if (statusFilter !== 'ALL' && s.current.status !== statusFilter) return false;
      if (
        q &&
        !s.nameAr.toLowerCase().includes(q) &&
        !s.classCode.toLowerCase().includes(q) &&
        !formatClassCodeAr(s.classCode).toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [classFilter, query, statusFilter, students]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="بحث عن تلميذ"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالاسم أو القسم..."
            className="h-9 w-full rounded-xl border border-slate-200 bg-white pe-3 ps-8 text-xs text-slate-700 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-slate-500 tabular-nums">
            عرض {filtered.length} من {students.length}
          </span>

          <select
            aria-label="تصفية التلاميذ حسب الوضعية"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
          >
            <option value="ALL">كل الوضعيات</option>
            {Object.entries(PROGRESSIVE_STATUS_AR).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية التلاميذ حسب القسم"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
          >
            <option value="ALL">كل الأقسام ({students.length})</option>
            {classOptions.map((c) => (
              <option key={c} value={c}>
                {formatClassCodeAr(c)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
          لا يوجد تلاميذ مطابقون للتصفية الحالية.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200/90">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold text-slate-600">
                <th className="px-3.5 py-2.5 text-start">التلميذ</th>
                <th className="px-3 py-2.5 text-start">المعدل</th>
                <th className="px-3.5 py-2.5 text-start">الرغبات والملمح</th>
                <th className="px-3 py-2.5 text-start">الاقتراح</th>
                <th className="px-3 py-2.5 text-start">الوضعية</th>
                <th className="px-3 py-2.5 text-center">تغييرات</th>
                <th className="px-3 py-2.5 text-center">المؤشرات</th>
                <th className="px-2.5 py-2.5 text-end">
                  <span className="sr-only">التفاصيل</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.map((s) => {
                const count = findingCountByStudent.get(s.studentId) ?? 0;
                const avgDelta =
                  station === 'T1T2' &&
                  s.previous &&
                  s.previous.generalAverage !== null &&
                  s.current.generalAverage !== null
                    ? Math.round((s.current.generalAverage - s.previous.generalAverage) * 100) / 100
                    : null;

                return (
                  <tr
                    key={s.studentId}
                    className="group transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-3.5 py-2.5 align-top">
                      <div className="flex flex-col gap-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectStudent(s)}
                            className="font-bold text-slate-900 hover:text-sky-700 hover:underline text-start"
                          >
                            {s.nameAr}
                          </button>
                          {s.arrival && (
                            <span className="rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                              وافد
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {formatClassCodeAr(s.classCode)}
                        </span>
                      </div>
                    </td>

                    <td className="px-3 py-2.5 align-top tabular-nums">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-bold text-slate-900">
                          {formatAverageAr(s.current.generalAverage)}
                        </span>
                        {avgDelta !== null && (
                          <span
                            className={cn(
                              'text-[10px] font-semibold',
                              avgDelta < 0
                                ? 'text-rose-600'
                                : avgDelta > 0
                                  ? 'text-emerald-600'
                                  : 'text-slate-400',
                            )}
                          >
                            {formatDeltaAr(avgDelta)} (ف1: {formatAverageAr(s.previous?.generalAverage ?? null)})
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-3.5 py-2.5 align-top">
                      {s.current.wishes.length === 0 ? (
                        <span className="text-[11px] text-slate-400">بدون رغبات مسجلة</span>
                      ) : (
                        <div className="flex flex-col gap-1">
                          {s.current.wishes.map((w) => {
                            const pillTone = w.compatibility
                              ? COMPATIBILITY_BADGE[w.compatibility]
                              : w.satisfied === true
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : w.satisfied === false
                                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                                  : 'border-slate-200 bg-slate-50 text-slate-600';
                            const belowSubjects = w.belowThresholdSubjects ?? [];
                            const missingSubjects = w.missingSubjects ?? [];
                            return (
                              <div
                                key={w.rank}
                                className="flex flex-wrap items-center gap-1.5 text-[11px]"
                              >
                                <span className="inline-flex size-4 shrink-0 items-center justify-center rounded bg-slate-100 text-[10px] font-bold text-slate-700 tabular-nums">
                                  {w.rank}
                                </span>
                                <span className="font-medium text-slate-800">
                                  {w.optionNameAr}
                                </span>
                                {w.profileAverage !== null && (
                                  <span
                                    className={cn(
                                      'rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                                      pillTone,
                                    )}
                                  >
                                    {formatAverageAr(w.profileAverage)}
                                    {w.threshold !== null && ` / ${formatAverageAr(w.threshold)}`}
                                  </span>
                                )}
                                {w.compatibility ? (
                                  <>
                                    <span
                                      className={cn(
                                        'rounded-md border px-1.5 py-0.5 text-[10px] font-semibold',
                                        COMPATIBILITY_BADGE[w.compatibility],
                                      )}
                                    >
                                      {PROGRESSIVE_COMPATIBILITY_AR[w.compatibility]}
                                    </span>
                                    {w.compatibility === 'PARTIAL' && belowSubjects.length > 0 && (
                                      <span className="text-[10px] text-amber-700">
                                        دون العتبة:{' '}
                                        {belowSubjects
                                          .map((b) => `${b.subjectNameAr} (${b.mark ?? '—'}/${b.threshold})`)
                                          .join('، ')}
                                      </span>
                                    )}
                                  </>
                                ) : w.optionType === 'STREAM' && missingSubjects.length > 0 ? (
                                  <span className="rounded-md border border-amber-200 bg-amber-50/70 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                    نقاط ناقصة: {missingSubjects.join('، ')}
                                  </span>
                                ) : w.optionType === 'STREAM' ? (
                                  <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                    ملمح غير مضبوط
                                  </span>
                                ) : null}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-2.5 align-top">
                      <div className="flex flex-col gap-1">
                        {s.current.proposedOptionNameAr ? (
                          <span className="inline-flex w-fit rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
                            {s.current.proposedOptionNameAr}
                          </span>
                        ) : (
                          <>
                            <span className="inline-flex w-fit rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                              بلا اقتراح
                            </span>
                            {noProposalReasonAr(s) && (
                              <span className="text-[10px] text-slate-500">
                                {noProposalReasonAr(s)}
                              </span>
                            )}
                          </>
                        )}
                        {station === 'T1T2' &&
                          s.previous &&
                          s.previous.proposedOptionId !== s.current.proposedOptionId && (
                            <span className="text-[10px] text-amber-700">
                              ف1: {s.previous.proposedOptionNameAr ?? 'بلا اقتراح'}
                            </span>
                          )}
                      </div>
                    </td>

                    <td className="px-3 py-2.5 align-top">
                      <span
                        className={cn(
                          'inline-flex w-fit rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                          s.current.placementOutcome === 'PLACED'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-rose-200 bg-rose-50 text-rose-700',
                        )}
                      >
                        {s.current.placementOutcome === 'PLACED' ? 'موجَّه' : 'غير موجَّه'}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 align-top text-center tabular-nums">
                      {s.metrics.wishChanges > 0 ? (
                        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-sky-100 px-1.5 py-0.5 text-[11px] font-bold text-sky-800">
                          {s.metrics.wishChanges}
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>

                    <td className="px-3 py-2.5 align-top text-center tabular-nums">
                      {count > 0 ? (
                        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-800">
                          {count}
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>

                    <td className="px-2.5 py-2.5 align-top text-end">
                      <button
                        type="button"
                        onClick={() => onSelectStudent(s)}
                        aria-label={`عرض مسار ${s.nameAr}`}
                        className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <span>مسار</span>
                        <ChevronLeft className="size-3" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
