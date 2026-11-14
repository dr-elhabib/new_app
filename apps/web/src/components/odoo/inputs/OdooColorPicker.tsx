'use client';

import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooColorDef {
  index: number;
  label: string;
  hex: string;
  bgClass: string;
  borderClass: string;
  checkClass: string;
}

export const ODOO_COLORS: readonly OdooColorDef[] = [
  {
    index: 0,
    label: 'بدون لون',
    hex: '#FFFFFF',
    bgClass: 'bg-white dark:bg-zinc-800',
    borderClass: 'border border-dashed border-muted-foreground/60',
    checkClass: 'text-foreground',
  },
  {
    index: 1,
    label: 'أحمر',
    hex: '#F06050',
    bgClass: 'bg-[#F06050]',
    borderClass: 'border border-[#F06050]',
    checkClass: 'text-white',
  },
  {
    index: 2,
    label: 'برتقالي',
    hex: '#F4A460',
    bgClass: 'bg-[#F4A460]',
    borderClass: 'border border-[#F4A460]',
    checkClass: 'text-white',
  },
  {
    index: 3,
    label: 'أصفر',
    hex: '#F7CD1F',
    bgClass: 'bg-[#F7CD1F]',
    borderClass: 'border border-[#F7CD1F]',
    checkClass: 'text-zinc-900',
  },
  {
    index: 4,
    label: 'أزرق سماوي',
    hex: '#6CC1ED',
    bgClass: 'bg-[#6CC1ED]',
    borderClass: 'border border-[#6CC1ED]',
    checkClass: 'text-white',
  },
  {
    index: 5,
    label: 'أرجواني غامق',
    hex: '#814968',
    bgClass: 'bg-[#814968]',
    borderClass: 'border border-[#814968]',
    checkClass: 'text-white',
  },
  {
    index: 6,
    label: 'وردي',
    hex: '#EB7E7F',
    bgClass: 'bg-[#EB7E7F]',
    borderClass: 'border border-[#EB7E7F]',
    checkClass: 'text-white',
  },
  {
    index: 7,
    label: 'فيروزي',
    hex: '#2C8397',
    bgClass: 'bg-[#2C8397]',
    borderClass: 'border border-[#2C8397]',
    checkClass: 'text-white',
  },
  {
    index: 8,
    label: 'أزرق داكن',
    hex: '#475577',
    bgClass: 'bg-[#475577]',
    borderClass: 'border border-[#475577]',
    checkClass: 'text-white',
  },
  {
    index: 9,
    label: 'قرمزي',
    hex: '#D6145F',
    bgClass: 'bg-[#D6145F]',
    borderClass: 'border border-[#D6145F]',
    checkClass: 'text-white',
  },
  {
    index: 10,
    label: 'أخضر',
    hex: '#30C381',
    bgClass: 'bg-[#30C381]',
    borderClass: 'border border-[#30C381]',
    checkClass: 'text-white',
  },
  {
    index: 11,
    label: 'بنفسجي',
    hex: '#9365B8',
    bgClass: 'bg-[#9365B8]',
    borderClass: 'border border-[#9365B8]',
    checkClass: 'text-white',
  },
];

export interface OdooColorPickerProps {
  selectedColor: number;
  onSelect: (colorIndex: number) => void;
  className?: string;
  disabled?: boolean;
  readOnly?: boolean;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

const sizeClasses = {
  sm: 'h-5 w-5',
  md: 'h-6 w-6',
  lg: 'h-7 w-7',
};

const checkSizes = {
  sm: 'h-3 w-3 stroke-[2.5]',
  md: 'h-3.5 w-3.5 stroke-[2.5]',
  lg: 'h-4 w-4 stroke-[2.5]',
};

export function OdooColorPicker({
  selectedColor,
  onSelect,
  className,
  disabled = false,
  readOnly = false,
  size = 'md',
  label = 'لوحة الألوان',
}: OdooColorPickerProps) {
  const [focusedIndex, setFocusedIndex] = React.useState<number | null>(null);
  const isInteractive = !disabled && !readOnly;

  const handleSelect = (index: number) => {
    if (isInteractive) {
      onSelect(index);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!isInteractive) return;

    let targetIndex = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      targetIndex = (index + 1) % ODOO_COLORS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      targetIndex = (index - 1 + ODOO_COLORS.length) % ODOO_COLORS.length;
    } else if (e.key === 'Home') {
      e.preventDefault();
      targetIndex = 0;
    } else if (e.key === 'End') {
      e.preventDefault();
      targetIndex = ODOO_COLORS.length - 1;
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      handleSelect(index);
      return;
    }

    if (targetIndex >= 0) {
      setFocusedIndex(targetIndex);
      const container = e.currentTarget.parentElement;
      const buttons = container?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
      buttons?.[targetIndex]?.focus();
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        'inline-flex flex-wrap items-center gap-1.5 p-1',
        disabled && 'opacity-50 cursor-not-allowed',
        className,
      )}
    >
      {ODOO_COLORS.map((color) => {
        const isSelected = selectedColor === color.index;
        const isCurrentFocus =
          focusedIndex !== null
            ? focusedIndex === color.index
            : isSelected || (selectedColor === 0 && color.index === 0);

        return (
          <button
            key={color.index}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={color.label}
            title={color.label}
            disabled={disabled || readOnly}
            tabIndex={readOnly ? -1 : isCurrentFocus ? 0 : -1}
            onClick={() => handleSelect(color.index)}
            onFocus={() => setFocusedIndex(color.index)}
            onKeyDown={(e) => handleKeyDown(e, color.index)}
            className={cn(
              'group relative flex items-center justify-center rounded-full transition-transform transition-shadow duration-150',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              sizeClasses[size],
              color.bgClass,
              color.borderClass,
              isInteractive && 'cursor-pointer hover:scale-115 active:scale-95',
              isSelected && 'ring-2 ring-primary ring-offset-2 shadow-xs',
              disabled && 'cursor-not-allowed',
            )}
          >
            {isSelected ? (
              <Check className={cn(checkSizes[size], color.checkClass)} aria-hidden="true" />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
