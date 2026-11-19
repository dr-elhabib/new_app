'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface FormSectionProps {
  title: string;
  children: React.ReactNode;
  className?: string;
}

/** A labelled field group inside a form modal: slate title over a divider. */
export function FormSection({ title, children, className }: FormSectionProps) {
  return (
    <section className={cn('space-y-4', className)}>
      <h3 className="border-b border-border pb-1.5 text-[13px] font-bold text-primary">{title}</h3>
      {children}
    </section>
  );
}
