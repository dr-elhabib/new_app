'use client';

import { Button } from '@/components/ui/button';

export interface StudentBulkBarProps {
  count: number;
  onExport: () => void;
  onClear: () => void;
}

/** Contextual bulk-action bar shown above the table when rows are selected. */
export function StudentBulkBar({ count, onExport, onClear }: StudentBulkBarProps) {
  if (count === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-info/40 bg-brand-tint px-4 py-2.5 motion-safe:animate-in motion-safe:fade-in-0">
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold tabular-nums text-primary">
          {count} محدد
        </span>
        <span className="hidden text-xs text-brand-tint-foreground/80 sm:inline">
          إجراءات جماعية على السجلات المحددة
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={onExport}>
          تصدير المحدد
        </Button>
        <button
          type="button"
          onClick={onClear}
          className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
        >
          إلغاء التحديد
        </button>
      </div>
    </div>
  );
}
