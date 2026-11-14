'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooButtonBoxProps {
  children: React.ReactNode;
  maxVisible?: number;
  className?: string;
}

export function OdooButtonBox({
  children,
  maxVisible: _maxVisible,
  className,
}: OdooButtonBoxProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-end gap-1 border-b border-border/40 pb-2 mb-4',
        className
      )}
    >
      {children}
    </div>
  );
}
