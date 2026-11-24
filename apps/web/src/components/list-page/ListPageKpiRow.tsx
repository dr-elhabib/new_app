'use client';

import type * as React from 'react';
import { cn } from '@/lib/utils';

export type KpiTone = 'slate' | 'sky' | 'amber' | 'emerald' | 'rose' | 'violet';

const TONE_STYLES: Record<
  KpiTone,
  {
    value: string;
    iconBox: string;
    hover: string;
    active: string;
  }
> = {
  slate: {
    value: 'text-slate-900',
    iconBox: 'bg-slate-50 text-slate-500 border-slate-200/70',
    hover: 'hover:border-slate-300 hover:shadow-sm',
    active: 'border-slate-800 ring-2 ring-slate-800/10 bg-slate-50/40',
  },
  sky: {
    value: 'text-sky-600',
    iconBox: 'bg-sky-50 text-sky-600 border-sky-100',
    hover: 'hover:border-sky-300 hover:shadow-sm',
    active: 'border-sky-500 ring-2 ring-sky-500/15 bg-sky-50/30',
  },
  amber: {
    value: 'text-amber-600',
    iconBox: 'bg-amber-50 text-amber-600 border-amber-100',
    hover: 'hover:border-amber-300 hover:shadow-sm',
    active: 'border-amber-500 ring-2 ring-amber-500/15 bg-amber-50/30',
  },
  emerald: {
    value: 'text-emerald-600',
    iconBox: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    hover: 'hover:border-emerald-300 hover:shadow-sm',
    active: 'border-emerald-500 ring-2 ring-emerald-500/15 bg-emerald-50/30',
  },
  rose: {
    value: 'text-rose-600',
    iconBox: 'bg-rose-50 text-rose-600 border-rose-100',
    hover: 'hover:border-rose-300 hover:shadow-sm',
    active: 'border-rose-500 ring-2 ring-rose-500/15 bg-rose-50/30',
  },
  violet: {
    value: 'text-violet-600',
    iconBox: 'bg-violet-50 text-violet-600 border-violet-100',
    hover: 'hover:border-violet-300 hover:shadow-sm',
    active: 'border-violet-500 ring-2 ring-violet-500/15 bg-violet-50/30',
  },
};

const GRID_COLS: Record<2 | 3 | 4 | 5, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-2 md:grid-cols-3',
  4: 'grid-cols-2 md:grid-cols-4',
  5: 'grid-cols-2 md:grid-cols-5',
};

export interface ListPageKpiRowProps {
  columns?: 2 | 3 | 4 | 5;
  children: React.ReactNode;
  className?: string;
}

/** Responsive grid row for top KPI/stat cards. */
export function ListPageKpiRow({ columns = 4, children, className }: ListPageKpiRowProps) {
  return <div className={cn('grid gap-3.5', GRID_COLS[columns], className)}>{children}</div>;
}

export interface ListPageKpiCardProps {
  label: string;
  value: number | string;
  hint?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  tone?: KpiTone;
  active?: boolean;
  loading?: boolean;
  onClick?: () => void;
  className?: string;
}

/** Single KPI card; renders as an accessible <button> when interactive (`onClick` provided). */
export function ListPageKpiCard({
  label,
  value,
  hint,
  icon,
  badge,
  tone = 'slate',
  active = false,
  loading = false,
  onClick,
  className,
}: ListPageKpiCardProps) {
  const styles = TONE_STYLES[tone];
  const cardClass = cn(
    'text-start w-full rounded-2xl border bg-white p-4 shadow-xs transition-[colors,box-shadow,transform] duration-150',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-1',
    onClick && `cursor-pointer active:scale-[0.99] ${styles.hover}`,
    active ? styles.active : 'border-slate-200/80',
    className,
  );

  const content = (
    <div className="flex items-start justify-between gap-2">
      <div className="flex flex-col items-start gap-1 min-w-0">
        <span className="text-xs font-medium text-slate-500 truncate">{label}</span>
        {loading ? (
          <span
            aria-hidden="true"
            className="mt-1.5 h-8 w-14 rounded-lg bg-slate-100 animate-pulse"
          />
        ) : (
          <div className={cn('text-3xl font-bold font-mono mt-1 tabular-nums', styles.value)}>
            {value}
          </div>
        )}
        {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
      </div>

      {(badge || icon) && (
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {badge}
          {icon && (
            <span
              className={cn(
                'inline-flex items-center justify-center size-8 rounded-xl border transition-colors',
                styles.iconBox,
              )}
            >
              {icon}
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={active} className={cardClass}>
        {content}
      </button>
    );
  }

  return <div className={cardClass}>{content}</div>;
}
