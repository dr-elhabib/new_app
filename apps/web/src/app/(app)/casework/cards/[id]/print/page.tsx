'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { PrintHeader, TechnicalCardDetail } from '@oriachad/shared';
import { DocumentBlock, EditableDocument } from '@/components/print/EditableDocument';
import { getSelectedYearId } from '@/lib/session';
import { profileService } from '@/services/profile.service';
import { technicalCardsService } from '@/services/technical-cards.service';

function SingleTechnicalCardPrintContent() {
  const { id } = useParams<{ id: string }>();
  const [card, setCard] = useState<TechnicalCardDetail | null>(null);
  const [header, setHeader] = useState<PrintHeader | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const yearId = getSelectedYearId();
    Promise.all([technicalCardsService.getById(id), profileService.printHeader(yearId)])
      .then(([detail, printHeader]) => {
        if (!cancelled) {
          setCard(detail);
          setHeader(printHeader);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'تعذّر تحميل البطاقة التقنية.');
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) return <p className="p-12 text-center text-sm text-destructive">{error}</p>;
  if (!card || !header) return <p className="p-12 text-center text-sm">جاري التحضير للطباعة…</p>;

  return (
    <EditableDocument header={{ ...header, documentTitle: `بطاقة تقنية: ${card.titleAr}` }}>
      <DocumentBlock label="المعلومات الأساسية">
        <table className="w-full border-collapse border border-slate-300 text-sm">
          <tbody>
            <tr>
              <th className="w-40 border border-slate-300 bg-slate-100 px-3 py-2 text-start">العنوان</th>
              <td className="border border-slate-300 px-3 py-2">{card.titleAr}</td>
            </tr>
            <tr>
              <th className="border border-slate-300 bg-slate-100 px-3 py-2 text-start">المجال</th>
              <td className="border border-slate-300 px-3 py-2">
                {card.categoryLookup?.nameAr ?? card.category}
              </td>
            </tr>
            {(card.plannedStart || card.plannedEnd) && (
              <tr>
                <th className="border border-slate-300 bg-slate-100 px-3 py-2 text-start">الفترة المبرمجة</th>
                <td className="border border-slate-300 px-3 py-2">
                  {card.plannedStart ?? '—'} → {card.plannedEnd ?? '—'}
                </td>
              </tr>
            )}
            {card.audiences && card.audiences.length > 0 && (
              <tr>
                <th className="border border-slate-300 bg-slate-100 px-3 py-2 text-start">الفئة المستهدفة</th>
                <td className="border border-slate-300 px-3 py-2">
                  {card.audiences.map((a) => a.nameAr).join('، ')}
                </td>
              </tr>
            )}
            {card.objectives && card.objectives.length > 0 && (
              <tr>
                <th className="border border-slate-300 bg-slate-100 px-3 py-2 text-start">الأهداف العامة</th>
                <td className="border border-slate-300 px-3 py-2">
                  {card.objectives.map((o) => o.contentAr).join('، ')}
                </td>
              </tr>
            )}
            {card.humanTools && card.humanTools.length > 0 && (
              <tr>
                <th className="border border-slate-300 bg-slate-100 px-3 py-2 text-start">الوسائل البشرية</th>
                <td className="border border-slate-300 px-3 py-2">
                  {card.humanTools.map((h) => `${h.firstName} ${h.lastName}`).join('، ')}
                </td>
              </tr>
            )}
            {card.materielToots && (
              <tr>
                <th className="border border-slate-300 bg-slate-100 px-3 py-2 text-start">الوسائل المادية</th>
                <td className="border border-slate-300 px-3 py-2">{card.materielToots}</td>
              </tr>
            )}
            {card.officialTexts && card.officialTexts.length > 0 && (
              <tr>
                <th className="border border-slate-300 bg-slate-100 px-3 py-2 text-start">النصوص الرسمية</th>
                <td className="border border-slate-300 px-3 py-2">
                  {card.officialTexts.map((t) => `${t.titleAr} (${t.number})`).join('، ')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </DocumentBlock>

      <DocumentBlock label="خطوات الإنجاز">
        {card.steps.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">لا توجد خطوات محددة.</p>
        ) : (
          <table className="mt-4 w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100">
                <th className="w-12 border border-slate-300 px-2 py-2">#</th>
                <th className="border border-slate-300 px-3 py-2 text-start">الإجراء</th>
              </tr>
            </thead>
            <tbody>
              {card.steps.map((step) => (
                <tr key={step.id}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">{step.position}</td>
                  <td className="border border-slate-300 px-3 py-1.5">{step.titleAr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DocumentBlock>

      {card.feedback && (
        <DocumentBlock label="الملاحظات والتقييم">
          <div className="mt-4 rounded border border-slate-300 p-3 text-sm">{card.feedback}</div>
        </DocumentBlock>
      )}
    </EditableDocument>
  );
}

export default function SingleTechnicalCardPrintPage() {
  return (
    <Suspense>
      <SingleTechnicalCardPrintContent />
    </Suspense>
  );
}
