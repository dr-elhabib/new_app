'use client';

import { Stethoscope } from 'lucide-react';

const INDICATOR_DOT_COLORS = [
  'bg-rose-500',
  'bg-amber-500',
  'bg-violet-500',
  'bg-sky-500',
];

export interface FollowUpIndicatorsSectionProps {
  indicators: string[];
  hasBottomBorder?: boolean;
}

export function FollowUpIndicatorsSection({
  indicators,
  hasBottomBorder = false,
}: FollowUpIndicatorsSectionProps) {
  if (indicators.length === 0) return null;

  return (
    <div className={`space-y-3 ${hasBottomBorder ? 'border-b border-border/60 pb-5' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
            <Stethoscope className="size-4" />
          </div>
          <h2 className="text-sm font-bold text-foreground">
            التشخيص والأعراض المرصودة
          </h2>
          <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 tabular-nums">
            {indicators.length} مؤشرات
          </span>
        </div>
        <span className="text-[11px] text-muted-foreground">
          مرتبط بدليل التشخيص التربوي
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {indicators.map((item, idx) => (
          <span
            key={idx}
            className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-2xs transition-colors hover:border-violet-300 hover:bg-violet-50/40"
          >
            <span
              className={`size-1.5 rounded-full shrink-0 ${
                INDICATOR_DOT_COLORS[idx % INDICATOR_DOT_COLORS.length]
              }`}
              aria-hidden="true"
            />
            <span>{item}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
