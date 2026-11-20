'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface RecordPagerProps {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  className?: string;
}

/** Odoo-style record counter `1-20 / 142` with prev/next square buttons. */
export function RecordPager({ page, limit, total, onPageChange, className }: RecordPagerProps) {
  if (total <= 0) return null;
  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const atStart = page <= 1;
  const atEnd = page >= pageCount;

  const btn =
    'flex size-8 items-center justify-center text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <span className="text-xs font-semibold tabular-nums text-slate-600" dir="ltr">
        {start}-{end} / {total}
      </span>
      <div className="inline-flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs">
        {/* Previous (older) page — chevron points to the start in RTL */}
        <button
          type="button"
          aria-label="الصفحة السابقة"
          disabled={atStart}
          onClick={() => onPageChange(page - 1)}
          className={cn(btn, 'border-e border-slate-200')}
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          aria-label="الصفحة التالية"
          disabled={atEnd}
          onClick={() => onPageChange(page + 1)}
          className={btn}
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  );
}
