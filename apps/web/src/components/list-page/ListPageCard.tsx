'use client';

import type * as React from 'react';
import { cn } from '@/lib/utils';

export interface ListPageCardProps {
  children: React.ReactNode;
  className?: string;
}

/** Unified card container enclosing the toolbar, data view (table/kanban), and pagination. */
export function ListPageCard({ children, className }: ListPageCardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-200/90 bg-white shadow-xs overflow-hidden',
        className,
      )}
    >
      {children}
    </div>
  );
}
