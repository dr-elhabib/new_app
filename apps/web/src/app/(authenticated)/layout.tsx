import type { ReactNode } from 'react';
import { RoleShell } from '@/components/shell/RoleShell';

export default function AuthenticatedLayout({ children }: { children: ReactNode }) {
  return <RoleShell>{children}</RoleShell>;
}
