'use client';

import { X } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooPercentageProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'defaultValue'> {
  value?: number | string;
  defaultValue?: number | string;
  onChange?: (value: number | undefined, event: React.ChangeEvent<HTMLInputElement>) => void;
  onValueChange?: (value: number | undefined) => void;
  min?: number;
  max?: number;
  step?: number;
  showBar?: boolean;
  variant?: 'standard' | 'inline';
  onClear?: () => void;
}

export const OdooPercentage = React.forwardRef<HTMLInputElement, OdooPercentageProps>(
  (
    {
      className,
      variant = 'standard',
      min = 0,
      max = 100,
      step = 1,
      showBar = true,
      value,
      defaultValue,
      onChange,
      onValueChange,
      onClear,
      ...props
    },
    ref,
  ) => {
    const isControlled = value !== undefined;
    const [internalValue, setInternalValue] = React.useState<number | string | undefined>(
      defaultValue,
    );

    const activeValue = isControlled ? value : internalValue;

    const numericValue = React.useMemo(() => {
      if (activeValue === undefined || activeValue === null || activeValue === '') return undefined;
      const parsed = typeof activeValue === 'number' ? activeValue : parseFloat(String(activeValue));
      return Number.isNaN(parsed) ? undefined : parsed;
    }, [activeValue]);

    const clampedPercent = React.useMemo(() => {
      if (numericValue === undefined) return 0;
      return Math.min(100, Math.max(0, numericValue));
    }, [numericValue]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      if (raw === '') {
        if (!isControlled) setInternalValue('');
        onChange?.(undefined, e);
        onValueChange?.(undefined);
        return;
      }

      const parsed = parseFloat(raw);
      if (Number.isNaN(parsed)) {
        if (!isControlled) setInternalValue(raw);
        onChange?.(undefined, e);
        onValueChange?.(undefined);
        return;
      }

      const clamped = Math.min(max, Math.max(min, parsed));
      if (!isControlled) {
        setInternalValue(clamped);
      }
      onChange?.(clamped, e);
      onValueChange?.(clamped);
    };

    const handleClear = () => {
      if (!isControlled) {
        setInternalValue('');
      }
      onClear?.();
      onValueChange?.(undefined);
    };

    const hasValue = activeValue !== undefined && activeValue !== null && String(activeValue).length > 0;
    const showClear = Boolean(onClear) && hasValue && !props.disabled && !props.readOnly;

    return (
      <div className="relative flex w-full flex-col">
        <div
          className={cn(
            'flex h-9 w-full items-center gap-2 text-sm transition-colors focus-within:ring-2 focus-within:ring-ring',
            variant === 'standard'
              ? 'rounded-md border border-input bg-card px-3 shadow-sm'
              : 'rounded-none border-b border-transparent bg-transparent px-1 hover:border-input focus-within:border-primary',
            props.disabled && 'cursor-not-allowed opacity-50',
          )}
        >
          <input
            ref={ref}
            type="number"
            min={min}
            max={max}
            step={step}
            value={activeValue ?? ''}
            onChange={handleChange}
            className={cn(
              'min-w-0 flex-1 bg-transparent py-1 outline-none focus-visible:ring-0 placeholder:text-muted-foreground disabled:cursor-not-allowed',
              className,
            )}
            {...props}
          />
          {showClear ? (
            <button
              type="button"
              aria-label="مسح"
              onClick={handleClear}
              className="flex shrink-0 rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
          <span className="flex shrink-0 select-none text-xs font-semibold text-muted-foreground">
            %
          </span>
        </div>
        {showBar ? (
          <div
            role="progressbar"
            aria-valuenow={numericValue ?? 0}
            aria-valuemin={min}
            aria-valuemax={max}
            className="mt-1 h-1 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full bg-primary transition-[width] duration-150"
              style={{ width: `${clampedPercent}%` }}
            />
          </div>
        ) : null}
      </div>
    );
  },
);

OdooPercentage.displayName = 'OdooPercentage';
