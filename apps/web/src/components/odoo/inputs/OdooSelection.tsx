'use client';

import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooSelectionOption {
  value: string;
  label: string;
}

export interface OdooSelectionProps {
  value?: string;
  onChange?: (val: string) => void;
  options: OdooSelectionOption[];
  placeholder?: string;
  readOnly?: boolean;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

export const OdooSelection = React.forwardRef<HTMLSelectElement, OdooSelectionProps>(
  (
    {
      value,
      onChange,
      options,
      placeholder = 'اختر...',
      readOnly = false,
      disabled = false,
      className,
      'aria-label': ariaLabel = 'قائمة الاختيار',
    },
    ref
  ) => {
    const selectedOption = options.find((opt) => opt.value === value);

    if (readOnly) {
      return (
        <div
          className={cn(
            'inline-flex items-center px-3 py-1.5 text-sm rounded-md border border-dashed border-input bg-muted/40 font-sans text-foreground',
            className
          )}
        >
          {selectedOption?.label || value || '—'}
        </div>
      );
    }

    return (
      <div
        className={cn(
          'relative flex items-center w-full rounded-md border border-input bg-background',
          'transition-colors',
          'focus-within:ring-2 focus-within:ring-ring focus-within:border-ring',
          disabled && 'opacity-50 cursor-not-allowed',
          className
        )}
      >
        <select
          ref={ref}
          value={value ?? ''}
          disabled={disabled}
          aria-label={ariaLabel}
          onChange={(e) => onChange?.(e.target.value)}
          className={cn(
            'w-full appearance-none bg-transparent ps-3 pe-8 py-1.5 text-sm font-sans text-start cursor-pointer',
            'focus:outline-none focus:ring-0 disabled:cursor-not-allowed'
          )}
        >
          {placeholder && (
            <option value="" disabled hidden={Boolean(value)}>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span
          className="absolute end-2.5 text-muted-foreground pointer-events-none"
          aria-hidden="true"
        >
          <ChevronDown className="h-4 w-4" />
        </span>
      </div>
    );
  }
);

OdooSelection.displayName = 'OdooSelection';
