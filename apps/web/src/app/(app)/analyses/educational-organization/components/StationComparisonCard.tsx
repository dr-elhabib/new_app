import type { OrganizationDiff } from '@oriachad/shared';

function deltaStr(prev: number, curr: number): string {
  const d = curr - prev;
  if (d === 0) return '0';
  return d > 0 ? `+${d}` : String(d);
}

export function StationComparisonCard({ comparison }: { comparison: OrganizationDiff }) {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            المقارنة مع {comparison.againstLabelAr}
          </h2>
          <p className="text-xs text-slate-500">
            الفروقات في التعداد والأفواج اللازمة مقارنة بآخر نسخة محفوظة
          </p>
        </div>
      </div>

      {comparison.rows.length === 0 ? (
        <p className="text-xs text-slate-500">لا توجد فروقات مسجلة مقارنة بالفصل الأول.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                <th className="px-3 py-2 text-start font-semibold">المستوى / الشعبة</th>
                <th className="px-3 py-2 text-start font-semibold">التعداد (ف1 ← الآن)</th>
                <th className="px-3 py-2 text-start font-semibold">الأفواج اللازمة</th>
                <th className="px-3 py-2 text-start font-semibold">المقترحة الجديدة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {comparison.rows.map((r) => (
                <tr key={r.key}>
                  <td className="px-3 py-2 font-medium text-slate-800">{r.labelAr}</td>
                  <td className="px-3 py-2 tabular-nums">
                    {r.headcount[0]} ← {r.headcount[1]} ({deltaStr(r.headcount[0], r.headcount[1])})
                  </td>
                  <td className="px-3 py-2 tabular-nums">
                    {r.groupsNeeded[0]} ← {r.groupsNeeded[1]} ({deltaStr(r.groupsNeeded[0], r.groupsNeeded[1])})
                  </td>
                  <td className="px-3 py-2 tabular-nums">
                    {r.proposedNew[0]} ← {r.proposedNew[1]} ({deltaStr(r.proposedNew[0], r.proposedNew[1])})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
