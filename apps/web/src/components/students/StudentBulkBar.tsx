'use client';

import { Download, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface StudentBulkBarProps {
  count: number;
  onExport: () => void;
  onClear: () => void;
}

/**
 * Contextual floating bulk-action bar matching the Oriashad design specification.
 * Renders fixed at the bottom-center when records are selected.
 */
export function StudentBulkBar({ count, onExport, onClear }: StudentBulkBarProps) {
  if (count === 0) return null;
  return (
    <div
      role="region"
      aria-label="إجراءات التلاميذ المحددين"
      aria-live="polite"
      className="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 flex w-[calc(100%-1.5rem)] sm:w-auto flex-wrap items-center justify-center gap-2 sm:gap-3 rounded-2xl border border-slate-700/80 bg-slate-900 px-3 sm:px-4 py-2.5 text-white shadow-2xl transition-transform motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2"
    >
      <div className="flex items-center gap-2 ps-1 pe-3 border-e border-slate-700">
        <span className="flex size-6 items-center justify-center rounded-full bg-blue-500 text-xs font-bold tabular-nums text-white">
          {count}
        </span>
        <span className="text-xs font-semibold whitespace-nowrap">تلميذ محدد</span>
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          onClick={onExport}
          className="h-8 gap-1.5 rounded-lg bg-slate-800 text-xs font-medium text-slate-100 hover:bg-slate-700 hover:text-white"
        >
          <Download className="size-3.5" aria-hidden="true" />
          <span>تصدير المحدد</span>
        </Button>
        <button
          type="button"
          onClick={onClear}
          aria-label="إلغاء التحديد"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

