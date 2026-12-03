import React from 'react';
import { cn } from '@/lib/utils';
import { EntitySelect, type EntitySelectOption } from './EntitySelect';

export type PickerOption = EntitySelectOption;

interface PickerField {
  label: string;
  options: PickerOption[];
  value: string | number | null;
  onChange: (value: string | number) => void;
  placeholder?: string;
  disabled?: boolean;
}

export interface CardEntityPickerProps extends PickerField {
  className?: string;
  secondaryPicker?: PickerField;
}

function Field({ label, options, value, onChange, placeholder, disabled }: PickerField) {
  return (
    <div className="flex w-full items-center gap-2 sm:w-auto sm:min-w-[240px]">
      <span className="text-xs font-semibold text-slate-500 shrink-0">{label}:</span>
      <div className="flex-1">
        <EntitySelect
          options={options}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          ariaLabel={label}
        />
      </div>
    </div>
  );
}

export function CardEntityPicker({
  className,
  secondaryPicker,
  ...primary
}: CardEntityPickerProps) {
  return (
    <div className={cn('flex flex-wrap items-center gap-4', className)}>
      <Field {...primary} />
      {secondaryPicker && <Field {...secondaryPicker} />}
    </div>
  );
}
