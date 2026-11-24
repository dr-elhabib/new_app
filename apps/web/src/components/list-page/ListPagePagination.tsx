'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ListPagePaginationProps {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  showSinglePage?: boolean;
  className?: string;
}

function buildPageRange(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);
  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

/** RTL-aware pagination footer rendered inside ListPageCard with numbered page buttons. */
export function ListPagePagination({
  page,
  limit,
  total,
  onPageChange,
  showSinglePage = false,
  className,
}: ListPagePaginationProps) {
  if (total <= 0) return null;
  const pageCount = Math.max(1, Math.ceil(total / limit));
  if (!showSinglePage && pageCount <= 1) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);
  const atStart = page <= 1;
  const atEnd = page >= pageCount;
  const pageRange = buildPageRange(page, pageCount);

  const navBtnClass =
    'inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400';

  return (
    <nav
      aria-label="تصفح الصفحات"
      className={cn(
        'px-4 py-3 border-t border-slate-100 bg-slate-50/40 flex flex-wrap items-center justify-between gap-3',
        className,
      )}
    >
      <p className="text-xs text-slate-500 tabular-nums">
        عرض <span className="font-semibold text-slate-700">{start}–{end}</span> من أصل{' '}
        <span className="font-semibold text-slate-700">{total}</span>
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="الصفحة السابقة"
          disabled={atStart}
          onClick={() => onPageChange(page - 1)}
          className={navBtnClass}
        >
          <ChevronRight aria-hidden="true" className="size-3.5" />
          <span>السابق</span>
        </button>

        <div className="hidden sm:flex items-center gap-1">
          {pageRange.map((entry, idx) =>
            entry === 'ellipsis' ? (
              <span key={`e-${idx}`} className="px-1.5 text-xs text-slate-400 select-none">
                …
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                onClick={() => onPageChange(entry)}
                aria-label={`صفحة ${entry}`}
                aria-current={entry === page ? 'page' : undefined}
                className={cn(
                  'min-w-8 h-8 px-2 rounded-lg text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400',
                  entry === page
                    ? 'bg-[#1E293B] text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900',
                )}
              >
                {entry}
              </button>
            ),
          )}
        </div>

        <span
          aria-current="page"
          className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 tabular-nums sm:bg-transparent sm:px-1 sm:text-[11px] sm:text-slate-500"
        >
          صفحة {page} من {pageCount}
        </span>

        <button
          type="button"
          aria-label="الصفحة التالية"
          disabled={atEnd}
          onClick={() => onPageChange(page + 1)}
          className={navBtnClass}
        >
          <span>التالي</span>
          <ChevronLeft aria-hidden="true" className="size-3.5" />
        </button>
      </div>
    </nav>
  );
}
