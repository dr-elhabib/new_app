'use client';

import * as React from 'react';
import { Calendar as CalendarIcon, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooDateProps {
  value: string; // YYYY-MM-DD
  onChange: (val: string) => void;
  quickShortcuts?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  className?: string;
  id?: string;
  name?: string;
}

export function formatLocalDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const OdooDate: React.FC<OdooDateProps> = ({
  value,
  onChange,
  quickShortcuts = true,
  disabled = false,
  readOnly = false,
  placeholder = 'YYYY-MM-DD',
  className,
  id,
  name,
}) => {
  const handleShortcut = (daysToAdd: number) => {
    if (disabled || readOnly) return;
    const target = new Date();
    if (daysToAdd !== 0) {
      target.setDate(target.getDate() + daysToAdd);
    }
    onChange(formatLocalDate(target));
  };

  const handleClear = () => {
    if (disabled || readOnly) return;
    onChange('');
  };

  return (
    <div className={cn('flex flex-col gap-1.5 w-full', className)}>
      <div
        className={cn(
          'flex h-9 w-full items-center gap-2 rounded-md border border-input bg-card px-2.5 text-sm transition-colors',
          'focus-within:ring-2 focus-within:ring-ring focus-within:border-transparent',
          disabled && 'cursor-not-allowed opacity-60 bg-muted/30',
          readOnly && 'border-transparent bg-transparent px-0 shadow-none cursor-default',
        )}
      >
        <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          id={id}
          name={name}
          type="date"
          aria-label="تاريخ"
          value={value || ''}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            'min-w-0 flex-1 bg-transparent py-1 outline-none focus-visible:ring-0 placeholder:text-muted-foreground disabled:cursor-not-allowed font-mono text-sm',
            readOnly && 'cursor-default font-normal',
          )}
        />
        {!readOnly && !disabled && value ? (
          <button
            type="button"
            aria-label="مسح التاريخ"
            onClick={handleClear}
            className="flex shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {quickShortcuts && !readOnly && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span className="text-[11px] font-medium text-muted-foreground/80">اختصارات:</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleShortcut(0)}
            className={cn(
              'rounded px-2 py-0.5 font-medium transition-colors border border-border/60 bg-muted/30 hover:bg-muted hover:text-foreground',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              disabled && 'pointer-events-none opacity-50',
            )}
          >
            اليوم
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleShortcut(1)}
            className={cn(
              'rounded px-2 py-0.5 font-medium transition-colors border border-border/60 bg-muted/30 hover:bg-muted hover:text-foreground',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              disabled && 'pointer-events-none opacity-50',
            )}
          >
            غداً
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleShortcut(7)}
            className={cn(
              'rounded px-2 py-0.5 font-medium transition-colors border border-border/60 bg-muted/30 hover:bg-muted hover:text-foreground',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              disabled && 'pointer-events-none opacity-50',
            )}
          >
            الأسبوع القادم
          </button>
        </div>
      )}
    </div>
  );
};
