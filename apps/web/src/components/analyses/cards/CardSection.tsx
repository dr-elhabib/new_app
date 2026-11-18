import React from 'react';
import { cn } from '@/lib/utils';

export interface CardSectionProps {
  title?: string;
  subtitle?: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function CardSection({ title, subtitle, badge, children, className }: CardSectionProps) {
  return (
    <section
      className={cn(
        'rounded-xl border border-border bg-card p-4 sm:p-6 text-card-foreground shadow-sm space-y-4',
        className,
      )}
    >
      {(title || subtitle || badge) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
          <div>
            {title && <h3 className="font-display text-base sm:text-lg font-bold text-foreground">{title}</h3>}
            {subtitle && <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
          {badge && <div>{badge}</div>}
        </div>
      )}
      <div>{children}</div>
    </section>
  );
}
