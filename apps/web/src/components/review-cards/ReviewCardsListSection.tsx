'use client';

import {
  formatClassCodeAr,
  ReviewCardStatus,
  type ReviewCardSummaryView,
} from '@oriachad/shared';
import { ArrowLeft, LayoutGrid, List, Search } from 'lucide-react';
import { useState } from 'react';

const STATUS_BADGE: Record<ReviewCardStatus, { label: string; cls: string }> = {
  DRAFT: { label: 'مسودة', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  FINALIZED: { label: 'معتمدة', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  DELIVERED: { label: 'معتمدة ومُسلَّمة', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

export function ReviewCardsListSection({
  totalCount,
  filteredCards,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  classFilter,
  onClassFilterChange,
  availableClasses,
  onOpenCard,
}: {
  totalCount: number;
  filteredCards: ReviewCardSummaryView[];
  search: string;
  onSearchChange: (v: string) => void;
  statusFilter: 'ALL' | 'DRAFT' | 'FINALIZED';
  onStatusFilterChange: (v: 'ALL' | 'DRAFT' | 'FINALIZED') => void;
  classFilter?: string;
  onClassFilterChange?: (v: string) => void;
  availableClasses?: Array<{ id: number; code: string }>;
  onOpenCard: (id: number) => void;
}) {
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white shadow-xs">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[240px] max-w-sm flex-1">
            <Search className="pointer-events-none absolute start-3 top-2.5 size-3.5 text-slate-400" />
            <input
              type="search"
              placeholder="ابحث باسم التلميذ أو القسم..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-1.5 pe-3 ps-8 text-xs focus:bg-white focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-medium">
            {(
              [
                ['ALL', 'الكل'],
                ['DRAFT', 'مسودة'],
                ['FINALIZED', 'معتمدة'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onStatusFilterChange(key)}
                className={`rounded-lg px-3 py-1 transition ${
                  statusFilter === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {availableClasses && availableClasses.length > 1 && onClassFilterChange && (
            <select
              aria-label="تصفية حسب القسم"
              value={classFilter ?? ''}
              onChange={(e) => onClassFilterChange(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-1.5 text-xs font-medium text-slate-700 focus:bg-white focus:outline-none"
            >
              <option value="">كل الأقسام</option>
              {availableClasses.map((cls) => (
                <option key={cls.id} value={String(cls.id)}>
                  {formatClassCodeAr(cls.code)}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span>
            عرض <strong className="text-slate-700">{filteredCards.length}</strong> من{' '}
            <strong className="text-slate-700">{totalCount}</strong> بطاقات
          </span>
          <div className="inline-flex rounded-lg border bg-slate-50 p-0.5">
            <button
              type="button"
              aria-label="عرض كجدول"
              onClick={() => setViewMode('table')}
              className={`rounded-md p-1.5 ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-400'
              }`}
            >
              <List className="size-3.5" />
            </button>
            <button
              type="button"
              aria-label="عرض كشبكة"
              onClick={() => setViewMode('grid')}
              className={`rounded-md p-1.5 ${
                viewMode === 'grid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-400'
              }`}
            >
              <LayoutGrid className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty state */}
      {filteredCards.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-400">
          {totalCount === 0
            ? 'لم يتم توليد أي بطاقة مراجعة لهذا الفصل بعد. استخدم «توليد جماعي» أو «توليد لتلميذ محدد».'
            : 'لا توجد بطاقات مطابقة لمعايير البحث أو التصفية.'}
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/60 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">التلميذ</th>
                <th className="px-4 py-3 font-medium">القسم</th>
                <th className="px-4 py-3 font-medium">الحصص / الأسبوع</th>
                <th className="px-4 py-3 font-medium">إجمالي الدقائق</th>
                <th className="px-4 py-3 font-medium">أولوية المراجعة</th>
                <th className="px-4 py-3 font-medium">الحالة</th>
                <th className="px-4 py-3 text-left font-medium">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCards.map((c) => {
                const badge = STATUS_BADGE[c.status];
                return (
                  <tr
                    key={c.id}
                    onClick={() => onOpenCard(c.id)}
                    className="cursor-pointer transition hover:bg-slate-50/80"
                  >
                    <td className="px-4 py-3.5 font-bold text-slate-900">{c.studentNameAr}</td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {formatClassCodeAr(c.classNameAr)}
                    </td>
                    <td className="px-4 py-3.5 font-medium tabular-nums text-slate-700">
                      {c.slotsCount} حصص
                    </td>
                    <td className="px-4 py-3.5 font-bold tabular-nums text-slate-800">
                      {c.totalWeeklyMinutes} د
                    </td>
                    <td className="px-4 py-3.5">
                      {c.topSubjectNameAr ? (
                        <span className="font-semibold text-rose-600">
                          {c.topSubjectNameAr}
                          {c.topSubjectMark !== null ? ` (${c.topSubjectMark})` : ''}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-left">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenCard(c.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                      >
                        <span>فتح البطاقة</span>
                        <ArrowLeft className="size-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredCards.map((c) => {
            const badge = STATUS_BADGE[c.status];
            return (
              <div
                key={c.id}
                onClick={() => onOpenCard(c.id)}
                className="flex cursor-pointer flex-col justify-between rounded-xl border border-slate-200/90 p-3.5 text-xs transition hover:border-slate-400 hover:shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-slate-900">{c.studentNameAr}</span>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <div className="mt-1 text-slate-500">{formatClassCodeAr(c.classNameAr)}</div>
                  <div className="mt-3 flex items-center justify-between text-slate-700">
                    <span>{c.slotsCount} حصص/أسبوع</span>
                    <span className="font-bold">{c.totalWeeklyMinutes} د</span>
                  </div>
                  {c.topSubjectNameAr && (
                    <div className="mt-1.5 text-[11px] font-medium text-rose-600">
                      الأولوية: {c.topSubjectNameAr}
                      {c.topSubjectMark !== null ? ` (${c.topSubjectMark})` : ''}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenCard(c.id);
                  }}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-lg border bg-slate-50 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <span>فتح البطاقة</span>
                  <ArrowLeft className="size-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
