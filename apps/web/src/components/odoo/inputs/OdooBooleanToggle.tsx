'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooBooleanToggleProps {
  checked: boolean;
  onChange: (val: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const sizeClasses = {
  sm: {
    track: 'h-4 w-7',
    thumb: 'h-3 w-3',
    checkedTranslate: 'ltr:translate-x-3 rtl:-translate-x-3',
  },
  md: {
    track: 'h-5 w-9',
    thumb: 'h-4 w-4',
    checkedTranslate: 'ltr:translate-x-4 rtl:-translate-x-4',
  },
  lg: {
    track: 'h-6 w-11',
    thumb: 'h-5 w-5',
    checkedTranslate: 'ltr:translate-x-5 rtl:-translate-x-5',
  },
};

export const OdooBooleanToggle = React.forwardRef<HTMLButtonElement, OdooBooleanToggleProps>(
  (
    {
      checked,
      onChange,
      label,
      description,
      disabled = false,
      id,
      name,
      className,
      size = 'md',
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const toggleId = id || generatedId;
    const currentSize = sizeClasses[size];

    const handleToggle = () => {
      if (!disabled) {
        onChange(!checked);
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (disabled) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleToggle();
      }
    };

    return (
      <div
        className={cn(
          'inline-flex items-center gap-2.5',
          disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
          className,
        )}
      >
        <button
          ref={ref}
          id={toggleId}
          name={name}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label || 'تبديل الحالة'}
          disabled={disabled}
          onClick={handleToggle}
          onKeyDown={handleKeyDown}
          data-state={checked ? 'checked' : 'unchecked'}
          className={cn(
            'relative inline-flex shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-200',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            'disabled:cursor-not-allowed disabled:opacity-50',
            checked ? 'bg-primary' : 'bg-input hover:bg-input/80',
            currentSize.track,
          )}
        >
          <span
            data-state={checked ? 'checked' : 'unchecked'}
            className={cn(
              'pointer-events-none block rounded-full bg-background shadow-xs transition-transform duration-200 ease-in-out',
              currentSize.thumb,
              checked ? currentSize.checkedTranslate : 'translate-x-0',
            )}
          />
        </button>

        {label ? (
          <label
            htmlFor={toggleId}
            onClick={(e) => {
              e.preventDefault();
              handleToggle();
            }}
            className={cn(
              'select-none text-sm font-medium text-foreground',
              disabled ? 'cursor-not-allowed' : 'cursor-pointer',
            )}
          >
            <span>{label}</span>
            {description ? (
              <span className="block text-xs font-normal text-muted-foreground">{description}</span>
            ) : null}
          </label>
        ) : null}
      </div>
    );
  },
);

OdooBooleanToggle.displayName = 'OdooBooleanToggle';
