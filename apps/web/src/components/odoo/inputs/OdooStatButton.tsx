'use client';

import Link from 'next/link';
import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooStatButtonProps {
  icon: LucideIcon | ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  count: number | string;
  label: string;
  onClick?: () => void;
  href?: string;
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  disabled?: boolean;
  className?: string;
  'data-testid'?: string;
}

export function OdooStatButton({
  icon: Icon,
  count,
  label,
  onClick,
  href,
  variant = 'default',
  disabled = false,
  className,
  'data-testid': testId,
}: OdooStatButtonProps) {
  const getIconColor = () => {
    switch (variant) {
      case 'primary':
        return 'text-primary';
      case 'success':
        return 'text-emerald-500';
      case 'warning':
        return 'text-amber-500';
      case 'danger':
        return 'text-destructive';
      case 'default':
      default:
        return 'text-primary';
    }
  };

  const content = (
    <>
      <Icon
        aria-hidden="true"
        className={cn(
          'size-5 shrink-0 transition-transform group-hover:scale-105',
          getIconColor(),
        )}
      />
      <div className="flex flex-col text-start leading-tight">
        <span className="font-bold text-sm sm:text-base tabular-nums text-foreground leading-none">
          {count}
        </span>
        <span className="mt-0.5 text-[11px] sm:text-xs text-muted-foreground leading-tight">
          {label}
        </span>
      </div>
    </>
  );

  const sharedClasses = cn(
    'group inline-flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2 shadow-2xs transition-colors hover:bg-muted/50 hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
    className,
  );

  if (href && !disabled) {
    return (
      <Link
        href={href}
        data-testid={testId}
        aria-label={`${count} ${label}`}
        className={sharedClasses}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      disabled={disabled}
      aria-label={`${count} ${label}`}
      className={sharedClasses}
    >
      {content}
    </button>
  );
}
