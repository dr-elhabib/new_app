'use client';

import * as React from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooBreadcrumbItem {
  label: string;
  href?: string;
  active?: boolean;
}

export interface OdooBreadcrumbProps {
  items: OdooBreadcrumbItem[];
  className?: string;
}

export function OdooBreadcrumb({ items, className }: OdooBreadcrumbProps) {
  return (
    <nav
      aria-label="مسار التنقل"
      className={cn('flex items-center text-sm font-medium', className)}
    >
      <ol className="flex items-center space-x-1.5 rtl:space-x-reverse">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          const isActive = item.active || isLast;

          return (
            <li key={`${item.label}-${index}`} className="inline-flex items-center">
              {index > 0 && (
                <ChevronLeft
                  className="h-3.5 w-3.5 mx-1 text-muted-foreground/60 rtl:rotate-0 rotate-180"
                  aria-hidden="true"
                />
              )}
              {isActive || !item.href ? (
                <span
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'text-foreground font-semibold',
                    isActive ? 'text-foreground' : 'text-muted-foreground'
                  )}
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  href={item.href}
                  className="text-muted-foreground hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                >
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
