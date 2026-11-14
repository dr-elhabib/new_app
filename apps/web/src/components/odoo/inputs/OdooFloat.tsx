'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooFloatProps {
  value?: number | null;
  onChange?: (val: number | null) => void;
  precision?: number;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  readOnly?: boolean;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

function formatFloat(val: number | null | undefined, precision: number): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '';
  return val.toFixed(precision);
}

export const OdooFloat = React.forwardRef<HTMLInputElement, OdooFloatProps>(
  (
    {
      value,
      onChange,
      precision = 2,
      min,
      max,
      step,
      placeholder = '0.00',
      readOnly = false,
      disabled = false,
      className,
      'aria-label': ariaLabel,
    },
    ref
  ) => {
    const [displayValue, setDisplayValue] = React.useState<string>(() =>
      formatFloat(value, precision)
    );
    const [isFocused, setIsFocused] = React.useState(false);

    React.useEffect(() => {
      if (!isFocused) {
        setDisplayValue(formatFloat(value, precision));
      }
    }, [value, precision, isFocused]);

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
      setDisplayValue(formatFloat(clamped, precision));
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      // Replace Arabic or European comma with dot for parsing
      const raw = e.target.value.replace(/,/g, '.').trim();
      if (!raw) {
        setDisplayValue('');
        onChange?.(null);
        return;
      }

      const parsed = parseFloat(raw);
      setDisplayValue(e.target.value);
      if (!Number.isNaN(parsed)) {
        onChange?.(parsed);
      }
    };

    return (
      <input
        ref={ref}
        type="text"
        inputMode="decimal"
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

OdooFloat.displayName = 'OdooFloat';
