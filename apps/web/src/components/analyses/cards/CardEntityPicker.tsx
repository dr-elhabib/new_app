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
    <div className="flex w-full flex-col gap-1.5 sm:w-72">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      <EntitySelect
        options={options}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        ariaLabel={label}
      />
    </div>
  );
}

export function CardEntityPicker({
  className,
  secondaryPicker,
  ...primary
}: CardEntityPickerProps) {
  return (
    <div className={cn('flex flex-wrap items-end gap-4', className)}>
      <Field {...primary} />
      {secondaryPicker && <Field {...secondaryPicker} />}
    </div>
  );
}
