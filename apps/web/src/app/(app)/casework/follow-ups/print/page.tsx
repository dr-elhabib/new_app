'use client';

import { Suspense, useEffect, useState } from 'react';
import type { PrintHeader } from '@oriachad/shared';
import { DocumentBlock, EditableDocument } from '@/components/print/EditableDocument';
import { getSelectedYearId } from '@/lib/session';
import { type FollowUpsPage, followUpsService } from '@/services/follow-ups.service';
import { profileService } from '@/services/profile.service';

const KIND_AR: Record<string, string> = {
  INDIVIDUAL: 'فردية',
  GROUP: 'جماعية',
};

const STATUS_AR: Record<string, string> = {
  OPEN: 'مفتوحة',
  RESOLVED: 'تمت المعالجة',
  REFERRED: 'محالة',
};

function FollowUpsPrintContent() {
  const [data, setData] = useState<FollowUpsPage | null>(null);
  const [header, setHeader] = useState<PrintHeader | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const yearId = getSelectedYearId();
    Promise.all([followUpsService.list({ limit: 100 }), profileService.printHeader(yearId)])
      .then(([pageRes, printHeader]) => {
        if (!cancelled) {
          setData(pageRes);
          setHeader(printHeader);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'تعذّر تحميل تقرير المتابعات.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <p className="p-12 text-center text-sm text-destructive">{error}</p>;
  if (!data || !header) return <p className="p-12 text-center text-sm">جاري التحضير للطباعة…</p>;

  return (
    <EditableDocument header={{ ...header, documentTitle: 'تقرير حالات المتابعة الإرشادية' }}>
      <DocumentBlock label="ملخص المتابعات">
        <table className="mb-6 w-full border-collapse border border-slate-300 text-sm">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-3 py-2">إجمالي المتابعات</th>
              <th className="border border-slate-300 px-3 py-2">المفتوحة</th>
              <th className="border border-slate-300 px-3 py-2">المغلقة</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-300 px-3 py-2 text-center font-semibold">
                {data.stats.total}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-center">
                {data.stats.total - data.stats.closed}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-center">{data.stats.closed}</td>
            </tr>
          </tbody>
        </table>
      </DocumentBlock>

      <DocumentBlock label={`جدول المتابعات (${data.items.length})`}>
        {data.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">لا توجد متابعات مسجلة.</p>
        ) : (
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-2">الرقم</th>
                <th className="border border-slate-300 px-2 py-2">النوع</th>
                <th className="border border-slate-300 px-3 py-2 text-start">المعني / الفوج</th>
                <th className="border border-slate-300 px-3 py-2 text-start">التشخيص / العنوان</th>
                <th className="border border-slate-300 px-2 py-2">تاريخ الفتح</th>
                <th className="border border-slate-300 px-2 py-2">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">{item.number}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    {KIND_AR[item.kind] ?? item.kind}
                  </td>
                  <td className="border border-slate-300 px-3 py-1.5">
                    {item.kind === 'GROUP' ? (item.groupName ?? 'فوج') : (item.studentName ?? '—')}
                  </td>
                  <td className="border border-slate-300 px-3 py-1.5">
                    {item.diagnosisTitle ?? item.titleAr}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
                    {item.openedOn}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    {STATUS_AR[item.status] ?? item.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DocumentBlock>
    </EditableDocument>
  );
}

export default function FollowUpsPrintPage() {
  return (
    <Suspense>
      <FollowUpsPrintContent />
    </Suspense>
  );
}
