'use client';

import React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export interface EntitySelectOption {
  id: string | number;
  label: string;
  secondaryLabel?: string;
}

export interface EntitySelectProps {
  options: EntitySelectOption[];
  value: string | number | null;
  onChange: (value: string | number) => void;
  placeholder?: string;
  disabled?: boolean;
  /** Accessible name, since the visible label lives beside the control. */
  ariaLabel?: string;
  className?: string;
}

/**
 * A single-select control that looks like a form field but opens a scrollable,
 * keyboard-navigable list (Radix menu: arrow keys, type-ahead, Esc). Shows the
 * selected option's label and an optional muted secondary line.
 */
export function EntitySelect({
  options,
  value,
  onChange,
  placeholder = 'اختر...',
  disabled = false,
  ariaLabel,
  className,
}: EntitySelectProps) {
  const selected = options.find((o) => o.id === value) ?? null;
  const isDisabled = disabled || options.length === 0;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={isDisabled}
          aria-label={ariaLabel}
          className={cn(
            'group flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-2xs transition-colors',
            'hover:border-primary/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
            'data-[state=open]:border-primary data-[state=open]:ring-2 data-[state=open]:ring-primary/30',
            'disabled:cursor-not-allowed disabled:opacity-50',
            className,
          )}
        >
          <span className="flex min-w-0 items-baseline gap-2">
            {selected ? (
              <>
                <span className="truncate font-medium">{selected.label}</span>
                {selected.secondaryLabel && (
                  <span className="truncate text-xs text-muted-foreground">
                    {selected.secondaryLabel}
                  </span>
                )}
              </>
            ) : (
              <span className="text-muted-foreground">{placeholder}</span>
            )}
          </span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180"
          />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        className="max-h-72 w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto"
      >
        {options.length === 0 ? (
          <div className="px-2 py-6 text-center text-xs text-muted-foreground">
            لا توجد عناصر
          </div>
        ) : (
          options.map((opt) => {
            const active = opt.id === value;
            return (
              <DropdownMenuItem
                key={opt.id}
                onSelect={() => onChange(opt.id)}
                className={cn('justify-between gap-3', active && 'bg-primary/10 text-primary')}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{opt.label}</span>
                  {opt.secondaryLabel && (
                    <span className="truncate text-xs text-muted-foreground">
                      {opt.secondaryLabel}
                    </span>
                  )}
                </span>
                {active && <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />}
              </DropdownMenuItem>
            );
          })
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
