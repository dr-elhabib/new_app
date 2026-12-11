'use client';

import type { ReviewCardImpactView } from '@oriachad/shared';

export function ImpactTab({ impact }: { impact: ReviewCardImpactView | null }) {
  if (!impact) {
    return <p className="py-8 text-center text-sm text-muted-foreground">جارٍ تحميل بيانات الأثر...</p>;
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border bg-card p-4">
          <div className="text-xs text-muted-foreground">إجمالي البطاقات</div>
          <div className="mt-1 text-2xl font-bold">{impact.totalCards}</div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="text-xs text-muted-foreground">نسبة التحسن</div>
          <div className="mt-1 text-2xl font-bold">
            {impact.improvedCount} / {impact.evaluatedCount}
          </div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="text-xs text-muted-foreground">متوسط تغير المعدل</div>
          <div className="mt-1 text-2xl font-bold">
            {impact.meanAverageDelta !== null
              ? `${impact.meanAverageDelta >= 0 ? '+' : ''}${impact.meanAverageDelta}`
              : '—'}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-right text-xs">
          <thead className="border-b bg-muted/40">
            <tr>
              <th className="p-3 font-medium">التلميذ</th>
              <th className="p-3 font-medium">القسم</th>
              <th className="p-3 font-medium">المعدل المرجعي</th>
              <th className="p-3 font-medium">المعدل المستهدف</th>
              <th className="p-3 font-medium">الفارق</th>
            </tr>
          </thead>
          <tbody>
            {impact.students.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-muted-foreground">
                  لا توجد بطاقات مراجعة في هذا الفصل بعد.
                </td>
              </tr>
            ) : (
              impact.students.map((st) => (
                <tr key={st.reviewCardId} className="border-b last:border-0">
                  <td className="p-3 font-medium">{st.studentNameAr}</td>
                  <td className="p-3">{st.classNameAr}</td>
                  <td className="p-3">{st.referenceAverage ?? '—'}</td>
                  <td className="p-3">{st.targetAverage ?? '—'}</td>
                  <td className="p-3 font-semibold">
                    {st.averageDelta === null
                      ? '—'
                      : `${st.averageDelta >= 0 ? '+' : ''}${st.averageDelta}`}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
