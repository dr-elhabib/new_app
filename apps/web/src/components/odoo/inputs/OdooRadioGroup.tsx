'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooRadioOption {
  value: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface OdooRadioGroupProps {
  options: OdooRadioOption[];
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  name?: string;
  orientation?: 'horizontal' | 'vertical';
}

export const OdooRadioGroup: React.FC<OdooRadioGroupProps> = ({
  options,
  value,
  onChange,
  disabled = false,
  readOnly = false,
  className,
  name,
  orientation = 'vertical',
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (disabled || readOnly) return;

    let targetIndex = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      // find next enabled option
      for (let i = 1; i <= options.length; i++) {
        const next = (index + i) % options.length;
        const opt = options[next];
        if (opt && !opt.disabled) {
          targetIndex = next;
          break;
        }
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      // find prev enabled option
      for (let i = 1; i <= options.length; i++) {
        const prev = (index - i + options.length) % options.length;
        const opt = options[prev];
        if (opt && !opt.disabled) {
          targetIndex = prev;
          break;
        }
      }
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      const currentOpt = options[index];
      if (currentOpt && !currentOpt.disabled) {
        onChange(currentOpt.value);
      }
      return;
    }

    if (targetIndex >= 0) {
      const nextOpt = options[targetIndex];
      if (nextOpt) {
        onChange(nextOpt.value);
        const cards = containerRef.current?.querySelectorAll<HTMLDivElement>('[role="radio"]');
        cards?.[targetIndex]?.focus();
      }
    }
  };

  return (
    <div
      ref={containerRef}
      role="radiogroup"
      data-name={name}
      aria-disabled={disabled || readOnly}
      className={cn(
        'grid gap-2.5',
        orientation === 'horizontal' ? 'sm:grid-flow-col sm:auto-cols-fr' : 'grid-cols-1',
        disabled && 'opacity-60 cursor-not-allowed',
        className,
      )}
    >
      {options.map((option, idx) => {
        const isSelected = option.value === value;
        const isItemDisabled = disabled || option.disabled;

        return (
          <div
            key={option.value}
            role="radio"
            aria-checked={isSelected}
            aria-disabled={isItemDisabled || readOnly}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => {
              if (!isItemDisabled && !readOnly) {
                onChange(option.value);
              }
            }}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={cn(
              'group relative flex items-start gap-3 p-3.5 rounded-lg border text-sm transition-colors cursor-pointer select-none',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
              isSelected
                ? 'border-primary bg-primary/5 text-foreground shadow-sm'
                : 'border-border/70 bg-card hover:border-border hover:bg-muted/30 text-card-foreground',
              (isItemDisabled || readOnly) && 'cursor-default pointer-events-none opacity-60',
            )}
          >
            {/* Custom Radio Circle */}
            <div
              className={cn(
                'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors',
                isSelected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-muted-foreground/60 bg-background group-hover:border-primary/80',
              )}
            >
              <div
                className={cn(
                  'h-1.5 w-1.5 rounded-full bg-primary-foreground transition-opacity',
                  isSelected ? 'opacity-100' : 'opacity-0',
                )}
              />
            </div>

            {/* Optional Icon */}
            {option.icon ? (
              <div className="shrink-0 text-muted-foreground group-hover:text-foreground mt-0.5">
                {option.icon}
              </div>
            ) : null}

            {/* Content: Title & Description */}
            <div className="flex-1 min-w-0">
              <div className="font-medium text-foreground leading-snug">{option.label}</div>
              {option.description ? (
                <div className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                  {option.description}
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
};
