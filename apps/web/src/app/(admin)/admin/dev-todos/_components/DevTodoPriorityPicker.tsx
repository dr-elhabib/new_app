'use client';

import { DEV_TODO_PRIORITIES, type DevTodoPriority } from '@oriachad/shared';
import { cn } from '@/lib/utils';
import { DEV_TODO_PRIORITY_MAP } from './dev-todo-stages';

export const DEV_TODO_INPUT_CLASS =
  'w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors';

export const DEV_TODO_TEXTAREA_CLASS =
  'w-full rounded-xl border border-input bg-background p-3.5 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors resize-y';

export interface DevTodoPriorityPickerProps {
  value: DevTodoPriority;
  onChange: (priority: DevTodoPriority) => void;
  labelId: string;
}

/** Accessible 4-option pill radio group for selecting a dev-todo priority. */
export function DevTodoPriorityPicker({
  value,
  onChange,
  labelId,
}: DevTodoPriorityPickerProps) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelId}
      className="grid grid-cols-2 sm:grid-cols-4 gap-2"
    >
      {DEV_TODO_PRIORITIES.map((priority) => {
        const meta = DEV_TODO_PRIORITY_MAP[priority];
        const selected = value === priority;
        return (
          <button
            key={priority}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(priority)}
            className={cn(
              'flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors',
              selected
                ? cn(meta.badgeClass, 'ring-2 ring-primary/20 shadow-xs')
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-slate-300',
            )}
          >
            <span className={cn('size-2 rounded-full shrink-0', meta.dotClass)} aria-hidden="true" />
            <span>{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}
