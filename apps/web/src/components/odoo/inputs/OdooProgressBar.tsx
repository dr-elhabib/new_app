'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  showPercentage?: boolean;
  thresholds?: boolean;
  variant?: 'default' | 'semantic' | 'primary' | 'success' | 'warning' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  'data-testid'?: string;
}

export function OdooProgressBar({
  value,
  max = 100,
  label,
  showPercentage = false,
  thresholds = false,
  variant = 'default',
  size = 'md',
  className,
  'data-testid': testId,
}: OdooProgressBarProps) {
  const percentage = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;

  const getColorClass = () => {
    if (thresholds || variant === 'semantic') {
      if (percentage < 33) return 'bg-destructive';
      if (percentage < 67) return 'bg-amber-500';
      return 'bg-emerald-500';
    }

    switch (variant) {
      case 'primary':
        return 'bg-primary';
      case 'success':
        return 'bg-emerald-500';
      case 'warning':
        return 'bg-amber-500';
      case 'danger':
        return 'bg-destructive';
      default:
        return 'bg-primary';
    }
  };

  const getHeightClass = () => {
    switch (size) {
      case 'sm':
        return 'h-1.5';
      case 'lg':
        return 'h-4';
      case 'md':
      default:
        return 'h-2.5';
    }
  };

  return (
    <div data-testid={testId} className={cn('w-full space-y-1.5', className)}>
      {(label || showPercentage) && (
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
          {label ? <span className="truncate">{label}</span> : <span />}
          {showPercentage && (
            <span className="shrink-0 tabular-nums font-semibold text-foreground">
              {percentage}%
            </span>
          )}
        </div>
      )}

      <div
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuetext={`${percentage}%`}
        className={cn('w-full overflow-hidden rounded-full bg-muted/60', getHeightClass())}
      >
        <div
          data-testid="progress-indicator"
          style={{ width: `${percentage}%` }}
          className={cn(
            'h-full rounded-full transition-[width] duration-300 ease-in-out',
            getColorClass(),
          )}
        />
      </div>
    </div>
  );
}
