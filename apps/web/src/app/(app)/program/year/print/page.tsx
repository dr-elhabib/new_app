'use client';

import { Suspense, useEffect, useState } from 'react';
import type { PrintHeader, ProgramItemView } from '@oriachad/shared';
import { DocumentBlock, EditableDocument } from '@/components/print/EditableDocument';
import { getSelectedYearId } from '@/lib/session';
import { profileService } from '@/services/profile.service';
import { programService } from '@/services/program.service';

const STATUS_AR: Record<string, string> = {
  PLANNED: 'مخططة',
  IN_PROGRESS: 'قيد الإنجاز',
  PAUSED: 'متوقفة مؤقتًا',
  DONE: 'منجزة',
  CANCELLED: 'ملغاة',
  NOT_COMPLETED: 'غير منجزة',
};

function YearPrintContent() {
  const [items, setItems] = useState<ProgramItemView[] | null>(null);
  const [header, setHeader] = useState<PrintHeader | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const yearId = getSelectedYearId();
    Promise.all([programService.yearItems(), profileService.printHeader(yearId)])
      .then(([programItems, printHeader]) => {
        if (!cancelled) {
          setItems(programItems);
          setHeader(printHeader);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'تعذّر تحميل البرنامج السنوي.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <p className="p-12 text-center text-sm text-destructive">{error}</p>;
  if (!items || !header) return <p className="p-12 text-center text-sm">جاري التحضير للطباعة…</p>;

  return (
    <EditableDocument header={{ ...header, documentTitle: 'البرنامج السنوي لنشاطات مستشار التوجيه' }}>
      <DocumentBlock label="جدول البرنامج السنوي">
        {items.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">لا توجد نشاطات مبرمجة في البرنامج السنوي.</p>
        ) : (
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-2">#</th>
                <th className="border border-slate-300 px-3 py-2 text-start">النشاط / المهمة</th>
                <th className="border border-slate-300 px-2 py-2">من</th>
                <th className="border border-slate-300 px-2 py-2">إلى</th>
                <th className="border border-slate-300 px-2 py-2">الحالة</th>
                <th className="border border-slate-300 px-2 py-2">التقدم</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => (
                <tr key={item.id}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">{idx + 1}</td>
                  <td className="border border-slate-300 px-3 py-1.5">{item.titleAr}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
                    {item.plannedStart}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
                    {item.plannedEnd}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    {STATUS_AR[item.status] ?? item.status}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    {item.progress.done}/{item.progress.total}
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

export default function YearProgramPrintPage() {
  return (
    <Suspense>
      <YearPrintContent />
    </Suspense>
  );
}
