'use client';

import { formatClassCodeAr, type ReviewCardImpactView } from '@oriachad/shared';
import { Award, CheckCircle2, TrendingDown, TrendingUp } from 'lucide-react';

export function ImpactTab({ impact }: { impact: ReviewCardImpactView | null }) {
  if (!impact) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border bg-white p-4" />
          ))}
        </div>
        <div className="h-56 animate-pulse rounded-2xl border bg-white" />
      </div>
    );
  }

  const improveRate =
    impact.evaluatedCount > 0
      ? Math.round((impact.improvedCount / impact.evaluatedCount) * 100)
      : null;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div>
            <div className="text-xs font-medium text-slate-500">البطاقات المعتمدة والمُسلَّمة</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {impact.totalCards}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              تم تقييم {impact.evaluatedCount} تلميذاً بنتائج الفصل المستهدف
            </div>
          </div>
          <div className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <Award className="size-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-xs">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-slate-500">نسبة التحسن</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums text-emerald-600">
                {impact.improvedCount} / {impact.evaluatedCount}
              </span>
              {improveRate !== null && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                  {improveRate}%
                </span>
              )}
            </div>
            {improveRate !== null && (
              <div className="mt-2 h-1.5 w-full max-w-[180px] overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${improveRate}%` }}
                />
              </div>
            )}
          </div>
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="size-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div>
            <div className="text-xs font-medium text-slate-500">متوسط تغير المعدل</div>
            <div
              className={`mt-1 text-2xl font-bold tabular-nums ${
                impact.meanAverageDelta === null
                  ? 'text-slate-400'
                  : impact.meanAverageDelta >= 0
                    ? 'text-emerald-600'
                    : 'text-rose-600'
              }`}
            >
              {impact.meanAverageDelta !== null
                ? `${impact.meanAverageDelta >= 0 ? '+' : ''}${impact.meanAverageDelta}`
                : '—'}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">مقارنة بالفصل المرجعي</div>
          </div>
          <div
            className={`flex size-10 items-center justify-center rounded-xl ${
              impact.meanAverageDelta !== null && impact.meanAverageDelta < 0
                ? 'bg-rose-50 text-rose-600'
                : 'bg-emerald-50 text-emerald-600'
            }`}
          >
            {impact.meanAverageDelta !== null && impact.meanAverageDelta < 0 ? (
              <TrendingDown className="size-5" />
            ) : (
              <TrendingUp className="size-5" />
            )}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <table className="w-full text-right text-xs">
          <thead className="border-b border-slate-100 bg-slate-50/70 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">التلميذ</th>
              <th className="px-4 py-3 font-medium">القسم</th>
              <th className="px-4 py-3 font-medium">المعدل المرجعي</th>
              <th className="px-4 py-3 font-medium">المعدل المستهدف</th>
              <th className="px-4 py-3 font-medium">الفارق</th>
              <th className="px-4 py-3 font-medium">تطور أبرز المواد</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {impact.students.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-400">
                  لا توجد بطاقات معتمدة أو مُسلَّمة لقياس أثرها في هذا الفصل بعد.
                </td>
              </tr>
            ) : (
              impact.students.map((st) => {
                const topSubjects = [...st.subjects]
                  .sort((a, b) => b.allocatedMinutes - a.allocatedMinutes)
                  .slice(0, 3);

                return (
                  <tr key={st.reviewCardId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">{st.studentNameAr}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatClassCodeAr(st.classNameAr)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">
                      {st.referenceAverage ?? '—'}
                    </td>
                    <td className="px-4 py-3 tabular-nums font-medium text-slate-900">
                      {st.targetAverage ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      {st.averageDelta === null ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                            st.averageDelta > 0
                              ? 'bg-emerald-50 text-emerald-700'
                              : st.averageDelta < 0
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {st.averageDelta >= 0 ? '+' : ''}
                          {st.averageDelta}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {topSubjects.map((subj) => (
                          <span
                            key={subj.subjectCode}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px]"
                          >
                            <span className="text-slate-700">{subj.subjectNameAr}</span>
                            {subj.markDelta !== null && (
                              <strong
                                className={
                                  subj.markDelta > 0
                                    ? 'text-emerald-600'
                                    : subj.markDelta < 0
                                      ? 'text-rose-600'
                                      : 'text-slate-500'
                                }
                              >
                                {subj.markDelta >= 0 ? '+' : ''}
                                {subj.markDelta}
                              </strong>
                            )}
                          </span>
                        ))}
                      </div>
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
