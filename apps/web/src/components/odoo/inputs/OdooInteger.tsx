'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooIntegerProps {
  value?: number | null;
  onChange?: (val: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  readOnly?: boolean;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

function formatInteger(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, useGrouping: true }).format(val);
}

export const OdooInteger = React.forwardRef<HTMLInputElement, OdooIntegerProps>(
  (
    {
      value,
      onChange,
      min,
      max,
      step = 1,
      placeholder = '0',
      readOnly = false,
      disabled = false,
      className,
      'aria-label': ariaLabel,
    },
    ref
  ) => {
    const [displayValue, setDisplayValue] = React.useState<string>(() => formatInteger(value));
    const [isFocused, setIsFocused] = React.useState(false);

    React.useEffect(() => {
      if (!isFocused) {
        setDisplayValue(formatInteger(value));
      }
    }, [value, isFocused]);

    const handleFocus = () => {
      if (readOnly || disabled) return;
      setIsFocused(true);
      setDisplayValue(value !== null && value !== undefined ? String(value) : '');
    };

    const handleBlur = () => {
      setIsFocused(false);
      if (value === null || value === undefined) {
        setDisplayValue('');
        return;
      }

      let clamped = value;
      if (min !== undefined && clamped < min) clamped = min;
      if (max !== undefined && clamped > max) clamped = max;

      if (clamped !== value) {
        onChange?.(clamped);
      }
      setDisplayValue(formatInteger(clamped));
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value.replace(/,/g, '').trim();
      if (!raw) {
        setDisplayValue('');
        onChange?.(null);
        return;
      }

      const parsed = parseInt(raw, 10);
      if (Number.isNaN(parsed)) {
        setDisplayValue(raw);
        return;
      }

      setDisplayValue(raw);
      onChange?.(parsed);
    };

    return (
      <input
        ref={ref}
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={displayValue}
        step={step}
        readOnly={readOnly}
        disabled={disabled}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onChange={handleChange}
        className={cn(
          'w-full px-3 py-1.5 text-sm rounded-md border border-input bg-background font-mono tabular-nums text-start',
          'transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring',
          'disabled:cursor-not-allowed disabled:opacity-50',
          readOnly && 'bg-muted/40 cursor-default border-dashed',
          className
        )}
      />
    );
  }
);

OdooInteger.displayName = 'OdooInteger';
