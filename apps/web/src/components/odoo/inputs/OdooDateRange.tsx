'use client';

import * as React from 'react';
import { Calendar as CalendarIcon, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatLocalDate } from './OdooDate';

export interface OdooDateRangeProps {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  onChange: (start: string, end: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
  quickPresets?: boolean;
  className?: string;
  startLabel?: string;
  endLabel?: string;
}

export const OdooDateRange: React.FC<OdooDateRangeProps> = ({
  startDate,
  endDate,
  onChange,
  disabled = false,
  readOnly = false,
  quickPresets = true,
  className,
  startLabel = 'من',
  endLabel = 'إلى',
}) => {
  const handlePreset = (type: 'week' | 'month' | 'quarter') => {
    if (disabled || readOnly) return;
    const now = new Date();

    if (type === 'week') {
      const day = now.getDay();
      // Saturday as start of week: Saturday is 6, Sunday is 0, Monday is 1...
      const diff = (day + 1) % 7;
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - diff);
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      onChange(formatLocalDate(startOfWeek), formatLocalDate(endOfWeek));
    } else if (type === 'month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      onChange(formatLocalDate(firstDay), formatLocalDate(lastDay));
    } else if (type === 'quarter') {
      const currentQuarter = Math.floor(now.getMonth() / 3);
      const firstDay = new Date(now.getFullYear(), currentQuarter * 3, 1);
      const lastDay = new Date(now.getFullYear(), currentQuarter * 3 + 3, 0);
      onChange(formatLocalDate(firstDay), formatLocalDate(lastDay));
    }
  };

  return (
    <div className={cn('flex flex-col gap-2 w-full', className)}>
      <div
        className={cn(
          'flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-md border border-input bg-card p-1.5 text-sm transition-colors',
          'focus-within:ring-2 focus-within:ring-ring focus-within:border-transparent',
          disabled && 'cursor-not-allowed opacity-60 bg-muted/30',
          readOnly && 'border-transparent bg-transparent p-0 shadow-none cursor-default',
        )}
      >
        {/* Start Date */}
        <div className="flex flex-1 min-w-[140px] items-center gap-1.5 px-1.5">
          <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="text-xs text-muted-foreground shrink-0">{startLabel}:</span>
          <input
            type="date"
            aria-label={startLabel}
            value={startDate || ''}
            disabled={disabled}
            readOnly={readOnly}
            onChange={(e) => onChange(e.target.value, endDate)}
            className={cn(
              'min-w-0 flex-1 bg-transparent py-0.5 outline-none focus-visible:ring-0 font-mono text-xs placeholder:text-muted-foreground disabled:cursor-not-allowed',
              readOnly && 'cursor-default font-normal',
            )}
          />
        </div>

        {/* Separator / Arrow */}
        <div className="hidden sm:flex shrink-0 items-center justify-center text-muted-foreground">
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-0 rotate-180" />
        </div>

        {/* End Date */}
        <div className="flex flex-1 min-w-[140px] items-center gap-1.5 px-1.5">
          <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="text-xs text-muted-foreground shrink-0">{endLabel}:</span>
          <input
            type="date"
            aria-label={endLabel}
            value={endDate || ''}
            disabled={disabled}
            readOnly={readOnly}
            onChange={(e) => onChange(startDate, e.target.value)}
            className={cn(
              'min-w-0 flex-1 bg-transparent py-0.5 outline-none focus-visible:ring-0 font-mono text-xs placeholder:text-muted-foreground disabled:cursor-not-allowed',
              readOnly && 'cursor-default font-normal',
            )}
          />
        </div>
      </div>

      {quickPresets && !readOnly && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span className="text-[11px] font-medium text-muted-foreground/80">فترات محددة:</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => handlePreset('week')}
            className={cn(
              'rounded px-2 py-0.5 font-medium transition-colors border border-border/60 bg-muted/30 hover:bg-muted hover:text-foreground',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              disabled && 'pointer-events-none opacity-50',
            )}
          >
            هذا الأسبوع
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => handlePreset('month')}
            className={cn(
              'rounded px-2 py-0.5 font-medium transition-colors border border-border/60 bg-muted/30 hover:bg-muted hover:text-foreground',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              disabled && 'pointer-events-none opacity-50',
            )}
          >
            هذا الشهر
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => handlePreset('quarter')}
            className={cn(
              'rounded px-2 py-0.5 font-medium transition-colors border border-border/60 bg-muted/30 hover:bg-muted hover:text-foreground',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              disabled && 'pointer-events-none opacity-50',
            )}
          >
            هذا الفصل
          </button>
        </div>
      )}
    </div>
  );
};
