'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooM2MOption {
  value: string;
  label: string;
  description?: string;
}

export interface OdooMany2ManyCheckboxesProps {
  options: OdooM2MOption[];
  selectedValues: string[];
  onChange: (values: string[]) => void;
  disabled?: boolean;
  className?: string;
}

export function OdooMany2ManyCheckboxes({
  options,
  selectedValues = [],
  onChange,
  disabled = false,
  className,
}: OdooMany2ManyCheckboxesProps) {
  const handleToggle = (value: string) => {
    if (disabled) return;
    if (selectedValues.includes(value)) {
      onChange(selectedValues.filter((v) => v !== value));
    } else {
      onChange([...selectedValues, value]);
    }
  };

  return (
    <div className={cn('space-y-2', className)}>
      {options.map((option) => {
        const isChecked = selectedValues.includes(option.value);
        const inputId = `odoo-m2m-${option.value}`;

        return (
          <label
            key={option.value}
            htmlFor={inputId}
            className={cn(
              'flex items-start gap-3 p-2 rounded-md border border-input/60 cursor-pointer select-none transition-colors',
              isChecked ? 'bg-primary/5 border-primary/40' : 'bg-background hover:bg-muted/40',
              disabled && 'opacity-50 cursor-not-allowed'
            )}
          >
            <input
              id={inputId}
              type="checkbox"
              checked={isChecked}
              disabled={disabled}
              onChange={() => handleToggle(option.value)}
              className={cn(
                'mt-0.5 h-4 w-4 rounded border-input text-primary',
                'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                'disabled:cursor-not-allowed'
              )}
            />
            <div className="flex-1 space-y-0.5">
              <div className="text-sm font-medium text-foreground leading-none">
                {option.label}
              </div>
              {option.description && (
                <p className="text-xs text-muted-foreground">
                  {option.description}
                </p>
              )}
            </div>
          </label>
        );
      })}
    </div>
  );
}
