'use client';

import * as React from 'react';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooHandleProps {
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

export function OdooHandle({
  onDragStart,
  onDragEnd,
  onMoveUp,
  onMoveDown,
  disabled = false,
  className,
  'aria-label': ariaLabel = 'إعادة ترتيب السطر',
}: OdooHandleProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      onMoveUp?.();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onMoveDown?.();
    }
  };

  return (
    <button
      type="button"
      role="button"
      aria-label={ariaLabel}
      disabled={disabled}
      draggable={!disabled}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onKeyDown={handleKeyDown}
      className={cn(
        'p-1 text-muted-foreground/60 hover:text-foreground cursor-grab active:cursor-grabbing rounded-sm',
        'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        disabled && 'cursor-not-allowed opacity-40',
        className
      )}
    >
      <GripVertical className="h-4 w-4" />
    </button>
  );
}
