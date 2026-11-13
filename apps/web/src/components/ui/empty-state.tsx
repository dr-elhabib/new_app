import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from './button';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: { label: string; href: string };
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-10 text-center">
      {icon ? (
        <span className="flex items-center justify-center rounded-full bg-secondary p-3 text-secondary-foreground">
          {icon}
        </span>
      ) : null}
      <p className="font-display text-lg font-semibold text-foreground">{title}</p>
      {description ? <p className="max-w-md text-sm text-muted-foreground">{description}</p> : null}
      {action ? (
        <Button asChild className="mt-2">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : null}
    </div>
  );
}
