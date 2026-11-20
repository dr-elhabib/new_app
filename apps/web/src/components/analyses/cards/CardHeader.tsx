import React from 'react';
import type { LucideIcon } from 'lucide-react';

export interface CardHeaderProps {
  icon: LucideIcon;
  /** The card type, e.g. «بطاقة التلميذ». */
  eyebrow: string;
  /** The entity's own name, shown prominently. */
  title: string;
  badges?: React.ReactNode;
  /** Optional selectors shown below a divider — turns the header into a record toolbar. */
  controls?: React.ReactNode;
}

/** Shared header for an analysis card: the entity's identity on the start, an avatar on the end, and optional selectors. */
export function CardHeader({ icon: Icon, eyebrow, title, badges, controls }: CardHeaderProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">{eyebrow}</p>
          <h2 className="truncate font-display text-2xl font-bold text-foreground">{title}</h2>
          {badges && <div className="mt-2 flex flex-wrap items-center gap-2">{badges}</div>}
        </div>
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground ring-1 ring-border">
          <Icon aria-hidden="true" className="size-7" />
        </span>
      </div>
      {controls && (
        <div className="-mx-5 -mb-5 mt-5 border-t border-border bg-muted/20 px-5 py-4">{controls}</div>
      )}
    </div>
  );
}
