'use client';

import { menuFor, type SessionInfo, UserRole } from '@oriachad/shared';
import { Menu } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useSession } from '@/lib/session';
import { HelpButton } from '../help/HelpButton';
import { AboutDialog } from './AboutDialog';
import { NotificationBell } from './NotificationBell';
import { Brand, ShellFrame, ShellLoadingSkeleton, UserAccountMenu } from './ShellPrimitives';

function AdminHeader({
  session,
  onMenu,
  menuButtonRef,
}: {
  session: SessionInfo;
  onMenu: () => void;
  menuButtonRef: React.RefObject<HTMLButtonElement | null>;
}) {
  return (
    <header className="sticky top-0 z-30 flex h-14 sm:h-16 items-center justify-between gap-3 border-b border-border/80 bg-card/95 px-3 sm:px-6 shadow-2xs backdrop-blur-md transition-colors relative">
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <Button
          ref={menuButtonRef}
          type="button"
          variant="ghost"
          size="icon"
          aria-label="فتح القائمة"
          className="lg:hidden size-9 rounded-xl text-muted-foreground hover:bg-muted/70 hover:text-foreground"
          onClick={onMenu}
        >
          <Menu aria-hidden="true" className="size-5" />
        </Button>
        <Brand href="/admin" subtitle="لوحة الإدارة" />
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <NotificationBell />
        <HelpButton />
        <AboutDialog />
        <div className="h-5 w-px bg-border/60 mx-0.5" />
        <UserAccountMenu session={session} showEstablishmentLink={false} />
      </div>
    </header>
  );
}

/** Presentational/interactive AdminShell view taking an already-resolved session. */
export function AdminShellView({
  session,
  children,
}: {
  session: SessionInfo | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!session) return;
    if (session.user.status !== 'ACTIVE') {
      router.replace('/pending');
      return;
    }
    if (session.user.role !== UserRole.ADMIN) {
      router.replace('/');
    }
  }, [session, router]);

  if (!session || session.user.status !== 'ACTIVE' || session.user.role !== UserRole.ADMIN) {
    return <ShellLoadingSkeleton />;
  }

  const items = menuFor(UserRole.ADMIN, null);

  return (
    <ShellFrame
      items={items}
      drawerOpen={drawerOpen}
      setDrawerOpen={setDrawerOpen}
      menuButtonRef={menuButtonRef}
      header={
        <AdminHeader
          session={session}
          onMenu={() => setDrawerOpen(true)}
          menuButtonRef={menuButtonRef}
        />
      }
    >
      {children}
    </ShellFrame>
  );
}

/** Dedicated RTL shell for ADMIN users: isolates admin chrome from adviser tools. */
export function AdminShell({ children }: { children: ReactNode }) {
  const { session } = useSession();
  return <AdminShellView session={session}>{children}</AdminShellView>;
}
