import React from 'react';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import { cn, getInitials } from '@/lib/utils';

export interface CardHeaderSummaryTile {
  label: string;
  value: string;
  tone?: 'default' | 'emerald' | 'rose';
}

export interface CardHeaderProps {
  icon: LucideIcon;
  /** The card type, e.g. «بطاقة التلميذ». */
  eyebrow: string;
  /** The entity's own name, shown prominently. */
  title: string;
  /** Show initials avatar instead of icon. */
  useInitials?: boolean;
  /** Optional rank or status pill next to the eyebrow. */
  rankBadge?: React.ReactNode;
  badges?: React.ReactNode;
  /** Optional summary KPI tiles shown on the end of the header. */
  summaryTiles?: CardHeaderSummaryTile[];
  /** Optional selectors shown below a divider — turns the header into a record toolbar. */
  controls?: React.ReactNode;
  onPrev?: () => void;
  onNext?: () => void;
  canPrev?: boolean;
  canNext?: boolean;
}

const TILE_TONE: Record<NonNullable<CardHeaderSummaryTile['tone']>, string> = {
  default: 'border-slate-200/80 bg-slate-50/70 text-slate-900',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  rose: 'border-rose-200 bg-rose-50 text-rose-700',
};

/** Shared hero header for an analysis card: identity + summary tiles + picker toolbar. */
export function CardHeader({
  icon: Icon,
  eyebrow,
  title,
  useInitials = false,
  rankBadge,
  badges,
  summaryTiles,
  controls,
  onPrev,
  onNext,
  canPrev = true,
  canNext = true,
}: CardHeaderProps) {
  const initials = useInitials ? getInitials(title) : '';

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-700 font-bold text-sm">
            {useInitials && initials ? initials : <Icon aria-hidden="true" className="size-6" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-medium text-slate-500">{eyebrow}</p>
              {rankBadge}
            </div>
            <h2 className="truncate font-display text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{title}</h2>
            {badges && <div className="mt-1.5 flex flex-wrap items-center gap-2">{badges}</div>}
          </div>
        </div>

        {summaryTiles && summaryTiles.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {summaryTiles.map((tile) => (
              <div
                key={tile.label}
                className={cn(
                  'min-w-[88px] rounded-xl border px-3 py-2 text-center',
                  TILE_TONE[tile.tone ?? 'default'],
                )}
              >
                <div className="text-[11px] font-medium text-slate-500">{tile.label}</div>
                <div className="mt-0.5 text-sm font-bold tabular-nums">{tile.value}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {(controls || onPrev || onNext) && (
        <div className="-mx-5 -mb-5 mt-5 flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3.5">
          <div className="min-w-0 flex-1">{controls}</div>
          {(onPrev || onNext) && (
            <div className="flex items-center gap-1.5 shrink-0 print:hidden">
              <button
                type="button"
                onClick={onPrev}
                disabled={!canPrev}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <ChevronRight className="size-3.5" aria-hidden="true" />
                <span>السابق</span>
              </button>
              <button
                type="button"
                onClick={onNext}
                disabled={!canNext}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <span>التالي</span>
                <ChevronLeft className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
