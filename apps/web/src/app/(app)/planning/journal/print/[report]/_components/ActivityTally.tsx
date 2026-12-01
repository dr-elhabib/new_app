import { JOURNAL_ACTIVITY_AR, type JournalReport } from '@oriachad/shared';
import { DocumentBlock } from '@/components/print/EditableDocument';

/**
 * The journal tally by activity type (and, for daily/monthly, the per-entry list), as the
 * journal print page has always printed it. Moved verbatim; only the heading is new.
 */
export function ActivityTally({ tally: data }: { tally: JournalReport }) {
  const total = data.rows.reduce(
    (a, r) => ({ count: a.count + r.count, beneficiaries: a.beneficiaries + r.beneficiaries, minutes: a.minutes + r.minutes }),
    { count: 0, beneficiaries: 0, minutes: 0 },
  );
  const hours = (m: number) => (m / 60).toFixed(1);

  return (
    <>
      <DocumentBlock label="الحصيلة">
        <h2 className="mb-2 font-bold">حصيلة النشاطات حسب النوع</h2>
        <table className="w-full border-collapse border border-slate-300 text-sm">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-3 py-2 text-start">نوع النشاط</th>
              <th className="border border-slate-300 px-3 py-2">العدد</th>
              <th className="border border-slate-300 px-3 py-2">المستفيدون</th>
              <th className="border border-slate-300 px-3 py-2">الساعات</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.activityType}>
                <td className="border border-slate-300 px-3 py-2">{JOURNAL_ACTIVITY_AR[r.activityType]}</td>
                <td className="border border-slate-300 px-3 py-2 text-center">{r.count}</td>
                <td className="border border-slate-300 px-3 py-2 text-center">{r.beneficiaries}</td>
                <td className="border border-slate-300 px-3 py-2 text-center">{hours(r.minutes)}</td>
              </tr>
            ))}
            <tr className="font-semibold bg-slate-50">
              <td className="border border-slate-300 px-3 py-2">المجموع</td>
              <td className="border border-slate-300 px-3 py-2 text-center">{total.count}</td>
              <td className="border border-slate-300 px-3 py-2 text-center">{total.beneficiaries}</td>
              <td className="border border-slate-300 px-3 py-2 text-center">{hours(total.minutes)}</td>
            </tr>
          </tbody>
        </table>
      </DocumentBlock>

      {data.entries && data.entries.length > 0 && (
        <DocumentBlock label="تفصيل النشاطات">
          <table className="w-full border-collapse border border-slate-300 text-sm mt-6">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-1">التاريخ</th>
                <th className="border border-slate-300 px-2 py-1">النشاط</th>
                <th className="border border-slate-300 px-2 py-1">الفئة</th>
                <th className="border border-slate-300 px-2 py-1">المستفيدون</th>
                <th className="border border-slate-300 px-2 py-1">المدة</th>
              </tr>
            </thead>
            <tbody>
              {data.entries.map((e) => (
                <tr key={e.id}>
                  <td className="border border-slate-300 px-2 py-1 whitespace-nowrap">{e.date}</td>
                  <td className="border border-slate-300 px-2 py-1">{e.titleAr}</td>
                  <td className="border border-slate-300 px-2 py-1">{e.audience ?? ''}</td>
                  <td className="border border-slate-300 px-2 py-1 text-center">{e.beneficiaries}</td>
                  <td className="border border-slate-300 px-2 py-1 text-center">{e.durationMinutes} د</td>
                </tr>
              ))}
            </tbody>
          </table>
        </DocumentBlock>
      )}
    </>
  );
}
