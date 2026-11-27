'use client';

import { Suspense, useEffect, useState } from 'react';
import type { InterviewsPage, PrintHeader } from '@oriachad/shared';
import { DocumentBlock, EditableDocument } from '@/components/print/EditableDocument';
import { getSelectedYearId } from '@/lib/session';
import { interviewsService } from '@/services/interviews.service';
import { profileService } from '@/services/profile.service';

const KIND_AR: Record<string, string> = {
  INDIVIDUAL: 'فردية',
  GROUP: 'جماعية',
};

const STATUS_AR: Record<string, string> = {
  SCHEDULED: 'مبرمجة',
  IN_PROGRESS: 'جارية',
  DONE: 'منجزة',
  CANCELLED: 'ملغاة',
};

const OUTCOME_AR: Record<string, string> = {
  RESOLVED: 'تمت المعالجة',
  CONTINUE: 'تتواصل المتابعة',
  REFERRED: 'توجيه / إحالة',
};

function InterviewsPrintContent() {
  const [data, setData] = useState<InterviewsPage | null>(null);
  const [header, setHeader] = useState<PrintHeader | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const yearId = getSelectedYearId();
    Promise.all([interviewsService.list({ limit: 100 }), profileService.printHeader(yearId)])
      .then(([pageRes, printHeader]) => {
        if (!cancelled) {
          setData(pageRes);
          setHeader(printHeader);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'تعذّر تحميل تقرير المقابلات.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <p className="p-12 text-center text-sm text-destructive">{error}</p>;
  if (!data || !header) return <p className="p-12 text-center text-sm">جاري التحضير للطباعة…</p>;

  return (
    <EditableDocument header={{ ...header, documentTitle: 'تقرير المقابلات الإرشادية' }}>
      {data.counts && (
        <DocumentBlock label="الإحصاء الإجمالي">
          <table className="mb-6 w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-3 py-2">المجموع</th>
                <th className="border border-slate-300 px-3 py-2">المبرمجة</th>
                <th className="border border-slate-300 px-3 py-2">الجارية</th>
                <th className="border border-slate-300 px-3 py-2">المنجزة</th>
                <th className="border border-slate-300 px-3 py-2">الملغاة</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-300 px-3 py-2 text-center font-semibold">
                  {data.counts.all}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-center">{data.counts.scheduled}</td>
                <td className="border border-slate-300 px-3 py-2 text-center">{data.counts.inProgress}</td>
                <td className="border border-slate-300 px-3 py-2 text-center">{data.counts.done}</td>
                <td className="border border-slate-300 px-3 py-2 text-center">{data.counts.cancelled}</td>
              </tr>
            </tbody>
          </table>
        </DocumentBlock>
      )}

      <DocumentBlock label={`جدول المقابلات (${data.items.length})`}>
        {data.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">لا توجد مقابلات مسجلة.</p>
        ) : (
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-2">الرقم</th>
                <th className="border border-slate-300 px-2 py-2">النوع</th>
                <th className="border border-slate-300 px-3 py-2 text-start">المعني / الفوج</th>
                <th className="border border-slate-300 px-3 py-2 text-start">التشخيص</th>
                <th className="border border-slate-300 px-2 py-2">الحالة</th>
                <th className="border border-slate-300 px-2 py-2">المآل</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => {
                const targetName =
                  item.kind === 'GROUP'
                    ? (item.group?.nameAr ?? 'فوج')
                    : (item.student?.fullName ?? '—');
                return (
                  <tr key={item.id}>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{item.number}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">
                      {KIND_AR[item.kind] ?? item.kind}
                      {item.withParent ? ' (ولي)' : ''}
                    </td>
                    <td className="border border-slate-300 px-3 py-1.5">{targetName}</td>
                    <td className="border border-slate-300 px-3 py-1.5">
                      {item.diagnosisSnapshot?.titleAr ?? '—'}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">
                      {STATUS_AR[item.status] ?? item.status}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">
                      {item.outcome ? (OUTCOME_AR[item.outcome] ?? item.outcome) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </DocumentBlock>
    </EditableDocument>
  );
}

export default function InterviewsPrintPage() {
  return (
    <Suspense>
      <InterviewsPrintContent />
    </Suspense>
  );
}
