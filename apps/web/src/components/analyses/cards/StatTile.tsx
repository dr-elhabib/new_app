import React from 'react';
import { cn } from '@/lib/utils';

export interface StatTileProps {
  label: string;
  value: React.ReactNode;
  accent?: boolean;
  className?: string;
}

/** A compact KPI tile: muted label over a large tabular-figure value. */
export function StatTile({ label, value, accent, className }: StatTileProps) {
  return (
    <div
      className={cn(
        'rounded-lg border p-3 text-center',
        accent ? 'border-primary/30 bg-primary/5' : 'border-border/80 bg-muted/40',
        className,
      )}
    >
      <span className="block text-xs text-muted-foreground">{label}</span>
      <span className="mt-1 block text-2xl font-bold tabular-nums text-foreground">{value}</span>
    </div>
  );
}
