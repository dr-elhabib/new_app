'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooAvatarProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  status?: 'online' | 'offline' | 'busy' | 'away';
  className?: string;
}

function getArabicInitials(name: string): string {
  if (!name.trim()) return '';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2);
  return `${parts[0]![0]}.${parts[parts.length - 1]![0]}`;
}

const sizeClasses = {
  sm: 'h-7 w-7 text-xs',
  md: 'h-9 w-9 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-lg',
};

const statusClasses = {
  online: 'bg-emerald-500',
  busy: 'bg-destructive',
  away: 'bg-amber-500',
  offline: 'bg-muted-foreground/40',
};

export function OdooAvatar({
  src,
  name,
  size = 'md',
  status,
  className,
}: OdooAvatarProps) {
  const [hasError, setHasError] = React.useState(false);

  return (
    <div className={cn('relative inline-flex shrink-0', className)}>
      <div
        className={cn(
          'relative flex items-center justify-center rounded-full overflow-hidden font-bold select-none',
          'bg-slate-100 text-slate-700 border border-slate-200/60',
          sizeClasses[size]
        )}
      >
        {src && !hasError ? (
          <img
            src={src}
            alt={name}
            onError={() => setHasError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="font-semibold uppercase tracking-tight">
            {getArabicInitials(name)}
          </span>
        )}
      </div>
      {status && (
        <span
          data-status={status}
          className={cn(
            'absolute bottom-0 end-0 rounded-full ring-2 ring-background',
            size === 'sm' ? 'h-2 w-2' : 'h-2.5 w-2.5',
            statusClasses[status]
          )}
          aria-label={`الحالة: ${status}`}
        />
      )}
    </div>
  );
}
