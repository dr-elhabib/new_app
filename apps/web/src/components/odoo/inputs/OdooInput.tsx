'use client';

import { X } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  variant?: 'standard' | 'inline';
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onClear?: () => void;
}

export const OdooInput = React.forwardRef<HTMLInputElement, OdooInputProps>(
  ({ className, variant = 'standard', leftIcon, rightIcon, onClear, value, ...props }, ref) => {
    const hasValue = value !== undefined && value !== null && String(value).length > 0;
    const showClear = Boolean(onClear) && hasValue && !props.disabled && !props.readOnly;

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
        {leftIcon ? <span className="flex shrink-0 text-muted-foreground">{leftIcon}</span> : null}
        <input
          ref={ref}
          value={value}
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
            onClick={onClear}
            className="flex shrink-0 rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
        {rightIcon ? <span className="flex shrink-0 text-muted-foreground">{rightIcon}</span> : null}
      </div>
    );
  },
);
OdooInput.displayName = 'OdooInput';
