'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooSeparatorProps {
  label?: string;
  className?: string;
}

export function OdooSeparator({ label, className }: OdooSeparatorProps) {
  if (!label) {
    return (
      <hr
        role="separator"
        className={cn('my-4 border-t border-border/60', className)}
      />
    );
  }

  return (
    <div
      role="separator"
      className={cn('relative my-5 flex items-center', className)}
    >
      <div className="flex-grow border-t border-border/60" />
      <span className="mx-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        {label}
      </span>
      <div className="flex-grow border-t border-border/60" />
    </div>
  );
}
