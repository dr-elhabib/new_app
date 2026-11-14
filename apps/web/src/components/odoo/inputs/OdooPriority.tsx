'use client';

import * as React from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooPriorityProps {
  value: number;
  maxStars?: number;
  onChange?: (val: number) => void;
  readOnly?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}

const sizeClasses = {
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
  lg: 'h-5 w-5',
};

export function OdooPriority({
  value = 0,
  maxStars = 3,
  onChange,
  readOnly = false,
  disabled = false,
  size = 'md',
  className,
  label = 'الأولوية',
}: OdooPriorityProps) {
  const [hoveredValue, setHoveredValue] = React.useState<number | null>(null);

  const isInteractive = !readOnly && !disabled;
  const activeCount = hoveredValue !== null ? hoveredValue : value;

  const handleClick = (starIndex: number) => {
    if (!isInteractive) return;
    // Classic Odoo behavior: clicking the currently active priority toggles it off to 0
    if (value === starIndex) {
      onChange?.(0);
    } else {
      onChange?.(starIndex);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, starIndex: number) => {
    if (!isInteractive) return;

    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      const nextVal = Math.min(value + 1, maxStars);
      onChange?.(nextVal);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      const prevVal = Math.max(value - 1, 0);
      onChange?.(prevVal);
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange?.(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange?.(maxStars);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      handleClick(starIndex);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onMouseLeave={() => {
        if (isInteractive) {
          setHoveredValue(null);
        }
      }}
      className={cn(
        'inline-flex items-center gap-0.5',
        disabled && 'opacity-50 cursor-not-allowed',
        className,
      )}
    >
      {Array.from({ length: maxStars }, (_, index) => {
        const starIndex = index + 1;
        const isFilled = starIndex <= activeCount;
        const isChecked = value === starIndex;

        return (
          <button
            key={starIndex}
            type="button"
            role="radio"
            aria-checked={isChecked}
            aria-label={`${starIndex} من ${maxStars}`}
            disabled={disabled || readOnly}
            tabIndex={readOnly ? -1 : isChecked || (value === 0 && starIndex === 1) ? 0 : -1}
            onClick={() => handleClick(starIndex)}
            onMouseEnter={() => {
              if (isInteractive) {
                setHoveredValue(starIndex);
              }
            }}
            onKeyDown={(e) => handleKeyDown(e, starIndex)}
            className={cn(
              'group relative flex items-center justify-center p-0.5 rounded-xs transition-colors duration-150',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
              isInteractive ? 'cursor-pointer hover:scale-110' : 'cursor-default',
              disabled && 'cursor-not-allowed',
            )}
          >
            <Star
              className={cn(
                sizeClasses[size],
                'transition-colors duration-150',
                isFilled
                  ? 'fill-amber-400 text-amber-500'
                  : 'fill-none text-muted-foreground/30 hover:text-amber-300',
              )}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
}
