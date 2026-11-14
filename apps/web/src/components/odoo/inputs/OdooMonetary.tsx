'use client';

import { X } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooMonetaryProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'defaultValue'> {
  value?: number | string;
  defaultValue?: number | string;
  onChange?: (value: number | undefined, event: React.ChangeEvent<HTMLInputElement>) => void;
  onValueChange?: (value: number | undefined) => void;
  currency?: string;
  currencyPosition?: 'start' | 'end';
  decimalScale?: number;
  variant?: 'standard' | 'inline';
  onClear?: () => void;
}

function formatMonetaryNumber(
  val: number | string | undefined | null,
  decimalScale: number = 2,
): string {
  if (val === undefined || val === null || val === '') return '';
  const clean = typeof val === 'string' ? val.replace(/,/g, '') : val;
  const num = typeof clean === 'number' ? clean : parseFloat(clean);
  if (Number.isNaN(num)) return '';
  return num.toLocaleString('en-US', {
    minimumFractionDigits: decimalScale,
    maximumFractionDigits: decimalScale,
  });
}

export const OdooMonetary = React.forwardRef<HTMLInputElement, OdooMonetaryProps>(
  (
    {
      className,
      variant = 'standard',
      currency = 'د.ج',
      currencyPosition = 'end',
      decimalScale = 2,
      value,
      defaultValue,
      onChange,
      onValueChange,
      onClear,
      onFocus,
      onBlur,
      ...props
    },
    ref,
  ) => {
    const isControlled = value !== undefined;
    const [internalValue, setInternalValue] = React.useState<number | string | undefined>(
      defaultValue,
    );
    const [isFocused, setIsFocused] = React.useState(false);
    const [rawInput, setRawInput] = React.useState<string>(() => {
      const initial = isControlled ? value : defaultValue;
      return initial !== undefined && initial !== null ? String(initial) : '';
    });

    const activeValue = isControlled ? value : internalValue;

    React.useEffect(() => {
      if (isControlled) {
        if (!isFocused) {
          setRawInput(value !== undefined && value !== null ? String(value) : '');
        }
      }
    }, [value, isControlled, isFocused]);

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      setIsFocused(true);
      const cleanVal = activeValue !== undefined && activeValue !== null ? String(activeValue) : '';
      setRawInput(cleanVal);
      onFocus?.(e);
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      setIsFocused(false);
      onBlur?.(e);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      setRawInput(raw);

      const clean = raw.replace(/,/g, '').trim();
      const parsed = clean === '' ? undefined : parseFloat(clean);
      const validNum = parsed !== undefined && !Number.isNaN(parsed) ? parsed : undefined;

      if (!isControlled) {
        setInternalValue(validNum);
      }

      onChange?.(validNum, e);
      onValueChange?.(validNum);
    };

    const handleClear = () => {
      setRawInput('');
      if (!isControlled) {
        setInternalValue(undefined);
      }
      onClear?.();
      onValueChange?.(undefined);
    };

    const displayValue = isFocused
      ? rawInput
      : formatMonetaryNumber(activeValue, decimalScale);

    const hasValue = activeValue !== undefined && activeValue !== null && String(activeValue).length > 0;
    const showClear = Boolean(onClear) && hasValue && !props.disabled && !props.readOnly;

    const currencyBadge = (
      <span
        data-testid="odoo-monetary-currency"
        className="flex shrink-0 select-none items-center rounded bg-muted/60 px-2 py-0.5 text-xs font-semibold text-muted-foreground"
      >
        {currency}
      </span>
    );

    return (
      <div
        className={cn(
          'flex h-9 w-full items-center gap-2 text-sm transition-colors focus-within:ring-2 focus-within:ring-ring',
          variant === 'standard'
            ? 'rounded-md border border-input bg-card px-3 shadow-sm'
            : 'rounded-none border-b border-transparent bg-transparent px-1 hover:border-input focus-within:border-primary',
          props.disabled && 'cursor-not-allowed opacity-50',
        )}
      >
        {currencyPosition === 'start' ? currencyBadge : null}
        <input
          ref={ref}
          type="text"
          inputMode="decimal"
          value={displayValue}
          onFocus={handleFocus}
          onBlur={handleBlur}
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
        {currencyPosition === 'end' ? currencyBadge : null}
      </div>
    );
  },
);

OdooMonetary.displayName = 'OdooMonetary';
