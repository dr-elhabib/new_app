'use client';

import { menuFor, type SessionInfo } from '@oriachad/shared';
import { ChevronDown, GraduationCap, HelpCircle, Info, LogOut, Menu, Search, User } from 'lucide-react';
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
    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground shadow-xs ring-1 ring-primary/20">
      <GraduationCap aria-hidden="true" className="size-5" />
    </span>
  );
}

function Brand() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2.5 rounded-xl transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <BrandMark />
      <span translate="no" className="font-display text-base sm:text-lg font-bold tracking-tight text-foreground">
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
    <header className="sticky top-0 z-30 flex h-14 sm:h-16 items-center justify-between gap-3 border-b border-border/70 bg-card/85 px-3 sm:px-6 shadow-2xs backdrop-blur-md transition-colors relative">
      {/* 1. Start: Brand & Full Search on large screens */}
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
        <Brand />

        <button
          type="button"
          onClick={onOpenPalette}
          className="hidden xl:inline-flex items-center gap-2.5 rounded-xl border border-border/70 bg-muted/25 hover:bg-background px-3 py-1.5 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground hover:shadow-2xs transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ms-2 select-none"
          aria-label="البحث العام (Ctrl+K)"
        >
          <Search className="size-3.5 text-muted-foreground/80 shrink-0" aria-hidden="true" />
          <span>البحث السريع…</span>
          <kbd className="pointer-events-none ms-3 inline-flex h-4 select-none items-center gap-0.5 rounded border border-border/80 bg-muted/60 px-1 font-mono text-[10px] font-medium text-muted-foreground">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* 2. Center: HeaderQuickActions */}
      <div className="flex flex-1 items-center justify-center px-2">
        <HeaderQuickActions />
      </div>

      {/* 3. End: Quick Search on medium screens, Year, Utilities, User */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenPalette}
          className="hidden md:inline-flex xl:hidden size-9 rounded-xl border border-border/70 bg-card text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-all items-center justify-center shadow-3xs"
          aria-label="البحث السريع"
          title="البحث السريع (Ctrl+K)"
        >
          <Search className="size-4" aria-hidden="true" />
        </button>

        <YearSelector currentYearId={session.currentYearId} />

        <div className="hidden sm:block h-5 w-px bg-border/60 mx-0.5" />

        <NotificationBell />
        <HelpButton />
        <AboutDialog />

        <div className="h-5 w-px bg-border/60 mx-0.5" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="قائمة الحساب"
              className="relative flex items-center gap-2 rounded-xl p-1 sm:pe-2.5 sm:ps-1 hover:bg-muted/70 transition-all focus-visible:ring-2 focus-visible:ring-ring border border-transparent hover:border-border/60"
            >
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-xs ring-1 ring-primary/20 shadow-2xs">
                <span className="text-xs font-semibold">{initialsOf(session.user.fullName)}</span>
              </div>
              <div className="hidden xl:flex flex-col text-start leading-none">
                <span className="text-xs font-semibold text-foreground line-clamp-1">{session.user.fullName}</span>
                <span className="text-[10px] text-muted-foreground mt-0.5">
                  {session.user.role === 'ADMIN' ? 'مدير النظام' : 'مستشار التوجيه'}
                </span>
              </div>
              <ChevronDown className="hidden sm:block size-3 text-muted-foreground/70" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 p-1.5 rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
            <div className="p-2 border-b border-border/60 mb-1">
              <p className="text-xs font-bold text-foreground line-clamp-1">{session.user.fullName}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1.5">
                <span className="inline-block size-1.5 rounded-full bg-emerald-500" />
                <span>{session.user.role === 'ADMIN' ? 'مدير النظام' : 'مستشار التوجيه'}</span>
              </p>
            </div>
            <DropdownMenuItem asChild>
              <Link href="/profile" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium">
                <User className="size-3.5 text-muted-foreground" aria-hidden="true" />
                <span>الملف الشخصي</span>
              </Link>
            </DropdownMenuItem>
            <AboutDialog
              trigger={
                <button
                  type="button"
                  className="flex w-full items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium text-foreground hover:bg-muted text-start"
                >
                  <Info className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  <span>عن المنصة والتحديثات</span>
                </button>
              }
            />
            <DropdownMenuItem asChild>
              <Link href="/help" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium">
                <HelpCircle className="size-3.5 text-muted-foreground" aria-hidden="true" />
                <span>دليل الاستخدام والمساعدة</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="my-1" />
            <DropdownMenuItem
              onSelect={() => void logout()}
              className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-semibold text-destructive hover:bg-destructive/10 focus:bg-destructive/10 focus:text-destructive"
            >
              <LogOut className="size-3.5 text-destructive" aria-hidden="true" />
              <span>تسجيل الخروج</span>
            </DropdownMenuItem>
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
