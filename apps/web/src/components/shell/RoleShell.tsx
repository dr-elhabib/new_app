'use client';

import { UserRole } from '@oriachad/shared';
import type { ReactNode } from 'react';
import { useSession } from '@/lib/session';
import { AdminShellView } from './AdminShell';
import { AppShellView } from './AppShell';
import { ShellLoadingSkeleton } from './ShellPrimitives';

/** Selects AdminShellView or AppShellView for shared authenticated routes without double-fetching /auth/me. */
export function RoleShell({ children }: { children: ReactNode }) {
  const { session } = useSession();

  if (!session) {
    return <ShellLoadingSkeleton />;
  }

  if (session.user.role === UserRole.ADMIN) {
    return <AdminShellView session={session}>{children}</AdminShellView>;
  }

  return <AppShellView session={session}>{children}</AppShellView>;
}
