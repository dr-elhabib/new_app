import { formatClassCodeAr, type OrganizationResult } from '@oriachad/shared';

function pct(part: number, total: number): string {
  return total > 0 ? `${Math.round((part / total) * 100)}٪` : '—';
}

export function ClassesTab({
  result,
  onSelectClass,
}: {
  result: OrganizationResult;
  onSelectClass: (classId: number) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-start text-xs">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
            <th className="px-3 py-2 text-start font-semibold">القسم</th>
            <th className="px-3 py-2 text-start font-semibold">المسجلون</th>
            <th className="px-3 py-2 text-start font-semibold">ناجح</th>
            <th className="px-3 py-2 text-start font-semibold">معيد</th>
            <th className="px-3 py-2 text-start font-semibold">متسرب</th>
            <th className="px-3 py-2 text-start font-semibold">غير مصنَّف</th>
            <th className="px-3 py-2 text-start font-semibold">متوسط الناجحين</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {result.classes.map((c) => (
            <tr
              key={c.classId}
              onClick={() => onSelectClass(c.classId)}
              className="cursor-pointer hover:bg-slate-50"
            >
              <td className="px-3 py-2 font-semibold text-slate-800">
                {formatClassCodeAr(c.code)}
              </td>
              <td className="px-3 py-2 tabular-nums">{c.counts.registered}</td>
              <td className="px-3 py-2 tabular-nums">
                {c.counts.pass} ({pct(c.counts.pass, c.counts.registered)})
              </td>
              <td className="px-3 py-2 tabular-nums">
                {c.counts.repeat} ({pct(c.counts.repeat, c.counts.registered)})
              </td>
              <td className="px-3 py-2 tabular-nums">
                {c.counts.leave} ({pct(c.counts.leave, c.counts.registered)})
              </td>
              <td className="px-3 py-2 tabular-nums">{c.counts.unknown}</td>
              <td className="px-3 py-2 tabular-nums">
                {c.passersAverage !== null ? c.passersAverage.toFixed(2) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
