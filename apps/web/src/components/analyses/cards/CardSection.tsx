'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CardSectionProps {
  title?: string;
  subtitle?: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
}

export function CardSection({
  title,
  subtitle,
  badge,
  children,
  className,
  collapsible = true,
  defaultCollapsed = false,
}: CardSectionProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const hasHeader = Boolean(title || subtitle || badge);

  return (
    <section
      className={cn(
        'rounded-xl border border-border bg-card p-4 sm:p-6 text-card-foreground shadow-sm',
        !collapsed && hasHeader && 'space-y-4',
        className,
      )}
    >
      {hasHeader &&
        (collapsible ? (
          <button
            type="button"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((prev) => !prev)}
            className={cn(
              'flex w-full flex-wrap items-center justify-between gap-2 text-start transition-colors hover:opacity-85',
              !collapsed && 'border-b border-border/60 pb-3',
            )}
          >
            <div>
              {title && <h3 className="font-display text-base sm:text-lg font-bold text-foreground">{title}</h3>}
              {subtitle && <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-2">
              {badge && <div>{badge}</div>}
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  'size-4 text-muted-foreground transition-transform duration-200',
                  collapsed && '-rotate-90',
                )}
              />
            </div>
          </button>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
            <div>
              {title && <h3 className="font-display text-base sm:text-lg font-bold text-foreground">{title}</h3>}
              {subtitle && <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
            </div>
            {badge && <div>{badge}</div>}
          </div>
        ))}
      {!collapsed && <div>{children}</div>}
    </section>
  );
}
