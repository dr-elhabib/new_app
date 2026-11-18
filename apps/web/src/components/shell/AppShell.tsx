'use client';

import { menuFor, type SessionInfo } from '@oriachad/shared';
import { GraduationCap, Menu, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { CommandPalette } from '@/components/odoo/CommandPalette';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { getSelectedYearId, logout, useSession } from '@/lib/session';
import { HelpButton } from '../help/HelpButton';
import { AboutDialog } from './AboutDialog';
import { HeaderQuickActions } from './HeaderQuickActions';
import { NotificationBell } from './NotificationBell';
import { Sidebar } from './sidebar';
import { SlimSidebar } from './SlimSidebar';
import { YearSelector } from './YearSelector';

function BrandMark() {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
      <GraduationCap aria-hidden="true" className="size-5" />
    </span>
  );
}

function Brand() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring"
    >
      <BrandMark />
      <span translate="no" className="font-display text-lg font-semibold text-primary">
        أوريٌاشاد
      </span>
    </Link>
  );
}

function initialsOf(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('');
}

function Header({
  session,
  onMenu,
  onOpenPalette,
  menuButtonRef,
}: {
  session: SessionInfo;
  onMenu: () => void;
  onOpenPalette: () => void;
  menuButtonRef: React.RefObject<HTMLButtonElement | null>;
}) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-card/95 px-4 py-2.5 shadow-sm backdrop-blur">
      <div className="flex items-center gap-2">
        <Button
          ref={menuButtonRef}
          type="button"
          variant="ghost"
          size="icon"
          aria-label="فتح القائمة"
          className="lg:hidden"
          onClick={onMenu}
        >
          <Menu aria-hidden="true" className="size-5" />
        </Button>
        <Brand />

        <div className="hidden sm:flex items-center ms-2">
          <HeaderQuickActions />
        </div>

        <button
          type="button"
          onClick={onOpenPalette}
          className="hidden md:inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted/80 hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ms-4 select-none"
          aria-label="البحث العام (Ctrl+K)"
        >
          <Search className="size-3.5" aria-hidden="true" />
          <span>البحث السريع…</span>
          <kbd className="pointer-events-none ms-1 inline-flex h-4 select-none items-center gap-0.5 rounded border border-border bg-card px-1 font-mono text-[10px] font-medium text-muted-foreground">
            Ctrl K
          </kbd>
        </button>
      </div>
      <div className="flex items-center gap-2">
        <NotificationBell />
        <HelpButton />
        <YearSelector currentYearId={session.currentYearId} />
        <AboutDialog />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="قائمة الحساب"
              className="rounded-full"
            >
              <span className="text-xs font-semibold">{initialsOf(session.user.fullName)}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{session.user.fullName}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/profile">الملف الشخصي</Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void logout()}>تسجيل الخروج</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

/** RTL shell: fixed sidebar on large screens, drawer below `lg`. */
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { session } = useSession();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (session && session.user.status !== 'ACTIVE') router.replace('/pending');
  }, [session, router]);

  if (!session || session.user.status !== 'ACTIVE') {
    return (
      <div aria-live="polite" aria-busy="true" className="space-y-3 p-8">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-56 w-full" />
        <span className="sr-only">جارٍ التحميل…</span>
      </div>
    );
  }

  const items = menuFor(session.user.role, session.user.schoolType);
  const selectedYear = getSelectedYearId();
  const isPastYear = selectedYear !== null && selectedYear !== session.currentYearId;
  const canEditPastYears = Boolean(session.user?.canEditPastYears);
  const readOnly = isPastYear && !canEditPastYears;

  return (
    <div className="min-h-screen bg-background lg:flex">
      <aside
        data-shell
        className="hidden shrink-0 border-s border-border bg-card lg:block"
      >
        <SlimSidebar items={items} />
      </aside>

      <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DialogContent
          side="start"
          className="lg:hidden"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            menuButtonRef.current?.focus();
          }}
        >
          <DialogTitle className="sr-only">القائمة الرئيسية</DialogTitle>
          <div className="mb-4">
            <BrandMark />
          </div>
          <Sidebar items={items} onNavigate={() => setDrawerOpen(false)} />
        </DialogContent>
      </Dialog>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />

      <div className="flex min-w-0 flex-1 flex-col">
        <div data-shell>
          <Header
            session={session}
            onMenu={() => setDrawerOpen(true)}
            onOpenPalette={() => setPaletteOpen(true)}
            menuButtonRef={menuButtonRef}
          />
          {readOnly && (
            <p className="bg-amber-50 px-4 py-2 text-center text-sm text-amber-800">
              سنة سابقة — قراءة فقط
            </p>
          )}
          {isPastYear && canEditPastYears && (
            <p className="border-b border-blue-200 bg-blue-50 px-4 py-2 text-center text-sm font-medium text-blue-800 flex items-center justify-center gap-1.5">
              <span>✏️</span>
              <span>سنة سابقة — التعديل مفعّل بترخيص من الإدارة</span>
            </p>
          )}
          {session.subscription?.state === 'EXPIRING' && (
            <p className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-800">
              تنبيه: سينتهي اشتراكك خلال {session.subscription.daysLeft} يوم. يرجى تجديد الاشتراك
              لضمان استمرار الخدمة.
            </p>
          )}
          {session.subscription?.state === 'EXPIRED' && (
            <p className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-center text-sm text-rose-800">
              انتهت صلاحية اشتراكك — الحساب في وضع القراءة فقط. يرجى التواصل مع الإدارة للتجديد.
            </p>
          )}
        </div>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
