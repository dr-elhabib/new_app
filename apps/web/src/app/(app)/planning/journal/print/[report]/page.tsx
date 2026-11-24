'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { JOURNAL_ACTIVITY_AR, type JournalReport, type PrintHeader } from '@oriachad/shared';
import { DocumentBlock, EditableDocument } from '@/components/print/EditableDocument';
import { getSelectedYearId } from '@/lib/session';
import { journalService } from '@/services/journal.service';
import { profileService } from '@/services/profile.service';

const TITLES: Record<string, string> = {
  daily: 'التقرير اليومي للنشاطات',
  monthly: 'التقرير الشهري للنشاطات',
  term: 'التقرير الفصلي للنشاطات',
  annual: 'الحصيلة السنوية للنشاطات',
};

function Report() {
  const { report } = useParams<{ report: string }>();
  const period = useSearchParams().get('period');
  const [data, setData] = useState<JournalReport | null>(null);
  const [header, setHeader] = useState<PrintHeader | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const yearId = getSelectedYearId();
    journalService
      .report(report, period)
      .then(setData)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'تعذّر إعداد التقرير.'));
    // Without the header the document can't render, so a failure must surface — not leave the
    // page on "preparing" forever.
    profileService
      .printHeader(yearId)
      .then(setHeader)
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : 'تعذّر تحميل ترويسة الطباعة.'),
      );
  }, [report, period]);

  if (error) return <p className="p-12 text-center text-sm text-destructive">{error}</p>;
  if (!data || !header) return <p className="p-12 text-center text-sm">جاري التحضير للطباعة…</p>;

  const total = data.rows.reduce(
    (a, r) => ({ count: a.count + r.count, beneficiaries: a.beneficiaries + r.beneficiaries, minutes: a.minutes + r.minutes }),
    { count: 0, beneficiaries: 0, minutes: 0 },
  );
  const hours = (m: number) => (m / 60).toFixed(1);

  return (
    <EditableDocument header={{ ...header, documentTitle: `${TITLES[report] ?? 'تقرير'} — ${data.period.label} (${data.period.from} → ${data.period.to})` }}>
      <DocumentBlock label="الحصيلة">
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
    </EditableDocument>
  );
}

export default function JournalReportPage() {
  return (
    <Suspense>
      <Report />
    </Suspense>
  );
}
