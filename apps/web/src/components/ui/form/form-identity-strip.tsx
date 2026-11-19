'use client';

import * as React from 'react';
import { OdooAvatar } from '@/components/odoo/widgets';
import { cn } from '@/lib/utils';

export interface FormIdentityStripProps {
  name: string;
  placeholder?: string;
  avatarSrc?: string | null;
  badges?: React.ReactNode;
  className?: string;
}

export function FormIdentityStrip({
  name,
  placeholder = '—',
  avatarSrc,
  badges,
  className,
}: FormIdentityStripProps) {
  const hasName = name.trim().length > 0;
  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-xl border border-border bg-surface-raised px-4 py-3',
        className,
      )}
    >
      <OdooAvatar name={hasName ? name : placeholder} src={avatarSrc} size="lg" />
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            'truncate font-display text-base font-semibold',
            hasName ? 'text-foreground' : 'text-fg-muted',
          )}
        >
          {hasName ? name : placeholder}
        </div>
        {badges && <div className="mt-1 flex flex-wrap items-center gap-1.5">{badges}</div>}
      </div>
    </div>
  );
}
