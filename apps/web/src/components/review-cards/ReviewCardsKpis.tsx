'use client';

import {
  ReviewCardStatus,
  type ReviewCardReadinessView,
  type ReviewCardSummaryView,
} from '@oriachad/shared';
import { AlertTriangle, CalendarCheck2, IdCard, ShieldCheck } from 'lucide-react';

export function ReviewCardsKpis({
  readiness,
  cards,
  statusFilter,
  onToggleApprovedFilter,
}: {
  readiness: ReviewCardReadinessView | null;
  cards: ReviewCardSummaryView[];
  statusFilter: 'ALL' | 'DRAFT' | 'FINALIZED';
  onToggleApprovedFilter: () => void;
}) {
  const draftCount = cards.filter((c) => c.status === ReviewCardStatus.DRAFT).length;
  const approvedCount = cards.length - draftCount;
  const withoutGrades = readiness?.studentsWithoutGradesCount ?? 0;
  const withGrades = readiness?.studentsWithGradesCount ?? 0;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Effective revision period */}
      <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-xs">
        <div>
          <div className="text-xs font-medium text-slate-500">الفترة الفعالة للمراجعة</div>
          <div className="mt-1 text-xl font-bold text-emerald-600">
            {readiness?.effectiveStudyDays !== null && readiness?.effectiveStudyDays !== undefined
              ? `${readiness.effectiveStudyDays} يوماً فعلياً`
              : 'غير محددة'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {readiness?.missingExamDate
              ? 'يرجى ضبط تاريخ الامتحان'
              : `بعد استثناء ${readiness?.holidayDays ?? 0} يوم عطلة`}
          </div>
        </div>
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
          <CalendarCheck2 className="size-5" />
        </div>
      </div>

      {/* 2. Generated cards */}
      <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div>
          <div className="text-xs font-medium text-slate-500">البطاقات المولدة</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{cards.length}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {withGrades} تلميذاً لديهم علامات
          </div>
        </div>
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
          <IdCard className="size-5" />
        </div>
      </div>

      {/* 3. Approved & delivered (clickable filter) */}
      <button
        type="button"
        onClick={onToggleApprovedFilter}
        className={`flex items-center justify-between rounded-2xl border p-4 text-right shadow-xs transition ${
          statusFilter === 'FINALIZED'
            ? 'border-emerald-500 bg-emerald-50/40'
            : 'border-slate-200/80 bg-white hover:bg-slate-50/60'
        }`}
      >
        <div>
          <div className="text-xs font-medium text-slate-500">معتمدة ومُسلَّمة</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tabular-nums text-emerald-600">
              {approvedCount}
            </span>
            <span className="text-xs font-semibold text-amber-600">· {draftCount} مسودة</span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {statusFilter === 'FINALIZED' ? 'انقر لإظهار الكل' : 'انقر لتصفية المعتمدة'}
          </div>
        </div>
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
          <ShieldCheck className="size-5" />
        </div>
      </button>

      {/* 4. Students without grades */}
      <div className="flex items-center justify-between rounded-2xl border border-amber-200/80 bg-amber-50/30 p-4 shadow-xs">
        <div>
          <div className="text-xs font-medium text-slate-500">تلاميذ بدون علامات</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-amber-700">{withoutGrades}</div>
          <div className="mt-0.5 text-[11px] font-medium text-amber-700/80">
            مستبعدون من التوليد التلقائي
          </div>
        </div>
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-100/80 text-amber-700">
          <AlertTriangle className="size-5" />
        </div>
      </div>
    </div>
  );
}
