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
  brand: 'border-slate-900/40 bg-slate-900/[0.03] dark:border-primary/50 dark:bg-primary/10 shadow-xs',
  amber: 'border-amber-500/50 bg-amber-500/[0.05] dark:border-amber-500/40 dark:bg-amber-950/20 shadow-xs',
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
        'flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors',
        checked
          ? onToneCard[tone]
          : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-card dark:hover:bg-surface-raised shadow-xs',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{label}</div>
        {subtext && (
          <div className="text-xs text-slate-600 dark:text-slate-300 font-medium mt-0.5 leading-relaxed">
            {subtext}
          </div>
        )}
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
