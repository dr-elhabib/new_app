import type { ReactNode } from 'react';
import { Badge, type BadgeProps } from './badge';

type Status = 'info' | 'success' | 'warning' | 'danger' | 'muted';

const VARIANT: Record<Status, BadgeProps['variant']> = {
  info: 'secondary',
  success: 'success',
  warning: 'warning',
  danger: 'destructive',
  muted: 'outline',
};

const EXTRA: Record<Status, string> = {
  info: '',
  success: '',
  warning: '',
  danger: '',
  muted: 'bg-muted text-muted-foreground',
};

export function StatusBadge({ status, children }: { status: Status; children: ReactNode }) {
  return (
    <Badge variant={VARIANT[status]} className={EXTRA[status]}>
      {children}
    </Badge>
  );
}
