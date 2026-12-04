import {
  PLACEMENT_OUTCOME_AR,
  PRE_ORIENTATION_STATUS_AR,
  type PreOrientationStationDiff,
} from '@oriachad/shared';

/** What changed between the finalized ف1 and this ف2 result, student by student. */
export function PreOrientationDiff({ diff }: { diff: PreOrientationStationDiff }) {
  return (
    <section aria-labelledby="po-diff-title" className="space-y-3">
      <h2 id="po-diff-title" className="text-sm font-semibold text-slate-800">
        مقارنة ف1 ← ف2
      </h2>
      <p className="text-xs text-slate-600">
        تمت مقارنة {diff.totalStudentsCompared} تلميذًا: تغيّر الاقتراح لـ {diff.proposalChangedCount}، وتغيّر التوزيع لـ{' '}
        {diff.placementChangedCount}.
      </p>
      {diff.changes.length === 0 ? (
        <p className="text-sm text-slate-500">لا تغيير بين المحطتين.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <caption className="sr-only">تغيّرات ف1 ← ف2</caption>
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th scope="col" className="px-3 py-2 text-start">التلميذ</th>
                <th scope="col" className="px-3 py-2 text-start">الحالة</th>
                <th scope="col" className="px-3 py-2 text-start">الاقتراح</th>
                <th scope="col" className="px-3 py-2 text-start">التوزيع</th>
              </tr>
            </thead>
            <tbody>
              {diff.changes.map((c) => (
                <tr key={c.studentId} className="border-t border-slate-100">
                  <td className="px-3 py-2">
                    {c.nameAr} <span className="text-xs text-slate-500">({c.classCode})</span>
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {PRE_ORIENTATION_STATUS_AR[c.f1Status]} ← {PRE_ORIENTATION_STATUS_AR[c.f2Status]}
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {c.f1ProposedOptionNameAr ?? '—'} ← {c.f2ProposedOptionNameAr ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {c.f1PlacedOptionNameAr ?? PLACEMENT_OUTCOME_AR[c.f1PlacementOutcome]} ←{' '}
                    {c.f2PlacedOptionNameAr ?? PLACEMENT_OUTCOME_AR[c.f2PlacementOutcome]}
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
