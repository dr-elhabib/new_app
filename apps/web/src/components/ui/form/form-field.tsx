'use client';

import * as React from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string | null;
  helper?: string;
  /** Rendered at the end of the label row (e.g. a live age pill). */
  trailing?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  required,
  error,
  helper,
  trailing,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={htmlFor}>
          {label}
          {required && <span className="ms-1 text-danger">*</span>}
        </Label>
        {trailing && <span className="shrink-0">{trailing}</span>}
      </div>
      {children}
      {helper && !error && <p className="text-xs text-fg-muted">{helper}</p>}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
