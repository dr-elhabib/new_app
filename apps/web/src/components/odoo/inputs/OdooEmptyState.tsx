'use client';

import { FolderOpen, type LucideIcon } from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';
import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooEmptyStateProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: LucideIcon | ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }> | ReactNode;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  children?: ReactNode;
  className?: string;
  'data-testid'?: string;
}

export function OdooEmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
  secondaryActionLabel,
  onSecondaryAction,
  children,
  className,
  'data-testid': testId,
}: OdooEmptyStateProps) {
  const renderIcon = () => {
    if (!icon) {
      return <FolderOpen aria-hidden="true" className="size-6 text-muted-foreground" />;
    }

    if (React.isValidElement(icon)) {
      return icon;
    }

    const IconComponent = icon as ComponentType<{
      className?: string;
      'aria-hidden'?: boolean | 'true' | 'false';
    }>;
    return <IconComponent aria-hidden="true" className="size-6 text-muted-foreground" />;
  };

  return (
    <div
      data-testid={testId}
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border/70 bg-muted/10 p-8 text-center sm:p-12',
        className,
      )}
    >
      <div
        data-testid="empty-state-icon"
        className="mb-4 flex size-12 items-center justify-center rounded-full bg-muted/60 text-muted-foreground shadow-2xs sm:size-14"
      >
        {renderIcon()}
      </div>

      <h3 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
        {title}
      </h3>

      {description && (
        <p className="mt-1.5 max-w-sm text-balance text-xs text-muted-foreground sm:text-sm">
          {description}
        </p>
      )}

      {(actionLabel && onAction) || (secondaryActionLabel && onSecondaryAction) ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            >
              {actionLabel}
            </button>
          )}

          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="inline-flex items-center justify-center rounded-lg border border-border bg-card px-4 py-2 text-xs font-medium text-foreground shadow-2xs transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      ) : null}

      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
