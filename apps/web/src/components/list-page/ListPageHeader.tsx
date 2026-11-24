'use client';

import type * as React from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ListPageBreadcrumb {
  label: string;
  href?: string;
}

export interface ListPageHeaderProps {
  breadcrumbs?: ListPageBreadcrumb[];
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}

/** Top header for list pages: RTL breadcrumbs, title/subtitle, and primary action buttons. */
export function ListPageHeader({
  breadcrumbs,
  title,
  subtitle,
  actions,
  className,
}: ListPageHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4',
        className,
      )}
    >
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav
            aria-label="مسار التنقل"
            className="text-xs font-medium text-slate-500 mb-1.5 flex flex-wrap items-center gap-1"
          >
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1">
                  {idx > 0 && (
                    <ChevronLeft aria-hidden="true" className="size-3 text-slate-400 shrink-0" />
                  )}
                  {crumb.href && !isLast ? (
                    <Link
                      href={crumb.href}
                      className="hover:text-slate-800 rounded px-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className={isLast ? 'text-slate-700 font-semibold' : undefined}>
                      {crumb.label}
                    </span>
                  )}
                </span>
              );
            })}
          </nav>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="text-xs sm:text-sm text-slate-500 mt-1">{subtitle}</p>}
      </div>

      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}
