import React from 'react';
import { cn } from '@/lib/utils';

export interface PickerOption {
  id: string | number;
  label: string;
  secondaryLabel?: string;
}

export interface CardEntityPickerProps {
  label: string;
  options: PickerOption[];
  value: string | number | null;
  onChange: (value: string | number) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  secondaryPicker?: {
    label: string;
    options: PickerOption[];
    value: string | number | null;
    onChange: (value: string | number) => void;
    placeholder?: string;
    disabled?: boolean;
  };
}

export function CardEntityPicker({
  label,
  options,
  value,
  onChange,
  placeholder = 'اختر...',
  disabled = false,
  className,
  secondaryPicker,
}: CardEntityPickerProps) {
  return (
    <div className={cn('flex flex-wrap items-center gap-4 bg-muted/30 p-3 rounded-lg border border-border/60', className)}>
      <div className="flex items-center gap-2 flex-1 min-w-[200px]">
        <label className="text-xs sm:text-sm font-semibold text-foreground whitespace-nowrap">
          {label}:
        </label>
        <select
          value={value ?? ''}
          onChange={(e) => {
            const val = e.target.value;
            if (!val) return;
            const numeric = Number(val);
            onChange(Number.isNaN(numeric) || typeof options[0]?.id === 'string' ? val : numeric);
          }}
          disabled={disabled || options.length === 0}
          className="w-full text-xs sm:text-sm rounded-md border border-input bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label} {opt.secondaryLabel ? `(${opt.secondaryLabel})` : ''}
            </option>
          ))}
        </select>
      </div>

      {secondaryPicker && (
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <label className="text-xs sm:text-sm font-semibold text-foreground whitespace-nowrap">
            {secondaryPicker.label}:
          </label>
          <select
            value={secondaryPicker.value ?? ''}
            onChange={(e) => {
              const val = e.target.value;
              if (!val) return;
              const numeric = Number(val);
              secondaryPicker.onChange(
                Number.isNaN(numeric) || typeof secondaryPicker.options[0]?.id === 'string' ? val : numeric,
              );
            }}
            disabled={secondaryPicker.disabled || secondaryPicker.options.length === 0}
            className="w-full text-xs sm:text-sm rounded-md border border-input bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
          >
            <option value="" disabled>
              {secondaryPicker.placeholder ?? 'اختر...'}
            </option>
            {secondaryPicker.options.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label} {opt.secondaryLabel ? `(${opt.secondaryLabel})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
