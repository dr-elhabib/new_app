'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Switch } from './switch';

export interface ToggleCardProps {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  subtext?: string;
  /** Tint applied when checked. */
  tone?: 'brand' | 'amber';
  id?: string;
  className?: string;
}

const onToneCard: Record<NonNullable<ToggleCardProps['tone']>, string> = {
  brand: 'border-primary/40 bg-primary/5',
  amber: 'border-warning/40 bg-warning/5',
};

export function ToggleCard({
  label,
  checked,
  onCheckedChange,
  subtext,
  tone = 'brand',
  id,
  className,
}: ToggleCardProps) {
  return (
    <div
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3 transition-colors',
        checked ? onToneCard[tone] : 'border-border bg-card hover:bg-surface-raised',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-foreground">{label}</div>
        {subtext && <div className="text-xs text-fg-muted">{subtext}</div>}
      </div>
      {/* Stop propagation so a click on the switch toggles exactly once. */}
      <span onClick={(e) => e.stopPropagation()} className="shrink-0">
        <Switch
          id={id}
          checked={checked}
          onCheckedChange={onCheckedChange}
          tone={tone}
          aria-label={label}
        />
      </span>
    </div>
  );
}
