'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id?: string;
  disabled?: boolean;
  /** On-state track color. */
  tone?: 'brand' | 'amber';
  'aria-label'?: string;
  className?: string;
}

const onToneClasses: Record<NonNullable<SwitchProps['tone']>, string> = {
  brand: 'bg-slate-900 border-slate-900 dark:bg-primary dark:border-primary',
  amber: 'bg-amber-500 border-amber-500 dark:bg-amber-500 dark:border-amber-500',
};

export function Switch({
  checked,
  onCheckedChange,
  id,
  disabled,
  tone = 'brand',
  className,
  ...aria
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      aria-label={aria['aria-label']}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-50',
        checked
          ? onToneClasses[tone]
          : 'border-slate-300 bg-slate-200/90 hover:bg-slate-300/80 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none block h-4 w-4 rounded-full bg-white shadow-sm ring-0 transition-transform',
          checked ? 'translate-x-[-16px] rtl:translate-x-[-16px]' : 'translate-x-[-2px] rtl:translate-x-[-2px]',
        )}
      />
    </button>
  );
}
