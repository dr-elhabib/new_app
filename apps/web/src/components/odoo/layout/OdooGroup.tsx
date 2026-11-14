'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooGroupProps {
  title?: string;
  colSpan?: 1 | 2;
  children: React.ReactNode;
  className?: string;
}

export function OdooGroup({
  title,
  colSpan = 2,
  children,
  className,
}: OdooGroupProps) {
  return (
    <div className={cn('space-y-3', className)}>
      {title && (
        <h3 className="text-sm font-semibold text-foreground/90 border-b border-border/40 pb-1">
          {title}
        </h3>
      )}
      <div
        className={cn(
          'grid gap-4',
          colSpan === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
        )}
      >
        {children}
      </div>
    </div>
  );
}
