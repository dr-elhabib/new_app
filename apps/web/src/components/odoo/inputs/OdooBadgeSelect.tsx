'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooBadgeSelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
}

export interface OdooBadgeSelectProps {
  options: OdooBadgeSelectOption[];
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  name?: string;
  size?: 'sm' | 'md';
}

export const OdooBadgeSelect: React.FC<OdooBadgeSelectProps> = ({
  options,
  value,
  onChange,
  disabled = false,
  readOnly = false,
  className,
  name,
  size = 'md',
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (disabled || readOnly) return;

    let targetIndex = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      targetIndex = (index + 1) % options.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      targetIndex = (index - 1 + options.length) % options.length;
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      const currentOpt = options[index];
      if (currentOpt) {
        onChange(currentOpt.value);
      }
      return;
    }

    if (targetIndex >= 0) {
      const nextOpt = options[targetIndex];
      if (nextOpt) {
        onChange(nextOpt.value);
        const buttons = containerRef.current?.querySelectorAll<HTMLButtonElement>('button[role="radio"]');
        buttons?.[targetIndex]?.focus();
      }
    }
  };

  return (
    <div
      ref={containerRef}
      role="radiogroup"
      aria-disabled={disabled || readOnly}
      className={cn(
        'inline-flex flex-wrap items-center gap-1.5 p-1 rounded-lg border border-border/60 bg-muted/20',
        disabled && 'opacity-60 cursor-not-allowed',
        className,
      )}
    >
      {options.map((option, idx) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            name={name}
            aria-checked={isSelected}
            tabIndex={isSelected ? 0 : -1}
            disabled={disabled}
            onClick={() => {
              if (!disabled && !readOnly) {
                onChange(option.value);
              }
            }}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
              size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm',
              isSelected
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'bg-background/80 text-muted-foreground hover:bg-muted hover:text-foreground',
              (disabled || readOnly) && 'cursor-default pointer-events-none',
            )}
          >
            {option.icon ? <span className="shrink-0">{option.icon}</span> : null}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
};
