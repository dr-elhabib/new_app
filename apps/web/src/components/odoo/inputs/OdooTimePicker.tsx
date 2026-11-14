'use client';

import * as React from 'react';
import { Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooTimePickerProps {
  value?: string;
  onChange?: (time: string) => void;
  stepMinutes?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

export const OdooTimePicker = React.forwardRef<HTMLInputElement, OdooTimePickerProps>(
  (
    {
      value = '',
      onChange,
      stepMinutes = 15,
      placeholder = '00:00',
      disabled = false,
      className,
      'aria-label': ariaLabel = 'اختيار الوقت',
    },
    ref
  ) => {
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
        <span
          className="ps-2.5 text-muted-foreground pointer-events-none"
          aria-hidden="true"
        >
          <Clock className="h-4 w-4" />
        </span>
        <input
          ref={ref}
          type="time"
          step={stepMinutes * 60}
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          aria-label={ariaLabel}
          onChange={(e) => onChange?.(e.target.value)}
          className={cn(
            'flex-1 bg-transparent px-2.5 py-1.5 text-sm font-mono tabular-nums text-start',
            'focus:outline-none focus:ring-0 disabled:cursor-not-allowed'
          )}
        />
      </div>
    );
  }
);

OdooTimePicker.displayName = 'OdooTimePicker';
