'use client';

import { Suspense, useEffect, useState } from 'react';
import type { PrintHeader, TechnicalCardRow } from '@oriachad/shared';
import { DocumentBlock, EditableDocument } from '@/components/print/EditableDocument';
import { getSelectedYearId } from '@/lib/session';
import { profileService } from '@/services/profile.service';
import { technicalCardsService } from '@/services/technical-cards.service';

const ORIGIN_AR: Record<string, string> = {
  REFERENCE: 'مرجعية رسمية',
  CLONE: 'منسوخة',
  OWN: 'خاصة',
};

function CardsPrintContent() {
  const [cards, setCards] = useState<TechnicalCardRow[] | null>(null);
  const [header, setHeader] = useState<PrintHeader | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const yearId = getSelectedYearId();
    Promise.all([technicalCardsService.list(), profileService.printHeader(yearId)])
      .then(([rows, printHeader]) => {
        if (!cancelled) {
          setCards(rows);
          setHeader(printHeader);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'تعذّر تحميل البطاقات التقنية.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <p className="p-12 text-center text-sm text-destructive">{error}</p>;
  if (!cards || !header) return <p className="p-12 text-center text-sm">جاري التحضير للطباعة…</p>;

  return (
    <EditableDocument header={{ ...header, documentTitle: 'فهرس البطاقات التقنية' }}>
      <DocumentBlock label={`قائمة البطاقات التقنية (${cards.length})`}>
        {cards.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">لا توجد بطاقات تقنية مسجلة.</p>
        ) : (
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-2">#</th>
                <th className="border border-slate-300 px-3 py-2 text-start">عنوان البطاقة</th>
                <th className="border border-slate-300 px-3 py-2 text-start">المجال</th>
                <th className="border border-slate-300 px-2 py-2">المصدر</th>
                <th className="border border-slate-300 px-2 py-2">الخطوات</th>
              </tr>
            </thead>
            <tbody>
              {cards.map((card, idx) => (
                <tr key={card.id}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">{idx + 1}</td>
                  <td className="border border-slate-300 px-3 py-1.5">{card.titleAr}</td>
                  <td className="border border-slate-300 px-3 py-1.5">{card.category}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    {ORIGIN_AR[card.origin] ?? card.origin}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">{card.stepsCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DocumentBlock>
    </EditableDocument>
  );
}

export default function AllTechnicalCardsPrintPage() {
  return (
    <Suspense>
      <CardsPrintContent />
    </Suspense>
  );
}
