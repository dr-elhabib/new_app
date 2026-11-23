'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PERIOD_TIMES, type Period, type PrintHeader, type WeekView } from '@oriachad/shared';
import { DocumentBlock, EditableDocument } from '@/components/print/EditableDocument';
import { apiFetch } from '@/lib/api';
import { getSelectedYearId } from '@/lib/session';

const DAYS_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'];
const PERIODS: Period[] = [1, 2, 3, 4, 5, 6, 7, 8];

function WeekPrint() {
  const week = Number(useSearchParams().get('week') ?? '1') || 1;
  const [data, setData] = useState<WeekView | null>(null);
  const [header, setHeader] = useState<PrintHeader | null>(null);

  useEffect(() => {
    const yearId = getSelectedYearId();
    apiFetch<WeekView>(`/program/week/${week}`).then(setData).catch(() => undefined);
    apiFetch<PrintHeader>(`/profile/print-header${yearId ? `?yearId=${yearId}` : ''}`)
      .then(setHeader)
      .catch(() => undefined);
  }, [week]);

  if (!data || !header) return <p className="p-12 text-center text-sm">جاري التحضير للطباعة...</p>;

  return (
    <EditableDocument header={{ ...header, documentTitle: `البرنامج الأسبوعي — الأسبوع ${week} (${data.dates[0]} → ${data.dates[4]})` }}>
      <DocumentBlock label="الجدول الأسبوعي">
      <table className="w-full border-collapse border border-slate-300 text-sm">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-300 px-2 py-1">الحصة</th>
            {DAYS_AR.map((d, i) => (
              <th key={d} className="border border-slate-300 px-2 py-1">
                {d} {data.dates[i]}
                {data.holidayDays[i] && ' (عطلة)'}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PERIODS.map((p) => (
            <tr key={p}>
              <td className="border border-slate-300 px-2 py-1 text-xs whitespace-nowrap">
                {PERIOD_TIMES[p].start}–{PERIOD_TIMES[p].end}
              </td>
              {DAYS_AR.map((_, day) => {
                const slot = data.slots.find((s) => s.day === day && s.period === p);
                return (
                  <td key={day} className="border border-slate-300 px-2 py-1 align-top">
                    {slot?.titleAr}
                    {slot?.note && <div className="text-xs text-slate-500">{slot.note}</div>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      </DocumentBlock>
    </EditableDocument>
  );
}

export default function WeekPrintPage() {
  return (
    <Suspense>
      <WeekPrint />
    </Suspense>
  );
}
