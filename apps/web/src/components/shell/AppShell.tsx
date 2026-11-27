'use client';

import { menuFor, type SessionInfo } from '@oriachad/shared';
import { Building2, ChevronDown, GraduationCap, HelpCircle, Info, LogOut, Menu, Search, User } from 'lucide-react';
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
      className="flex items-center gap-2.5 rounded-xl transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring select-none"
    >
      <BrandMark />
      <div className="flex flex-col text-start">
        <span translate="no" className="font-display text-base font-bold tracking-tight text-foreground leading-tight">
          أوريٌاشاد
        </span>
        <span className="text-[11px] text-muted-foreground leading-tight hidden sm:block">
          منصة التوجيه المدرسي
        </span>
      </div>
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
    <header className="sticky top-0 z-30 flex h-14 sm:h-16 items-center justify-between gap-3 border-b border-border/80 bg-card/95 px-3 sm:px-6 shadow-2xs backdrop-blur-md transition-colors relative">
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

        <div className="hidden md:flex items-center relative w-64 lg:w-72 ms-2">
          <Search className="size-4 text-muted-foreground absolute end-3 pointer-events-none" aria-hidden="true" />
          <input
            type="text"
            readOnly
            onClick={onOpenPalette}
            onFocus={onOpenPalette}
            placeholder="البحث السريع…"
            aria-label="البحث العام (Ctrl+K)"
            className="w-full h-9 pe-9 ps-14 text-xs sm:text-sm bg-muted/30 border border-input rounded-lg text-foreground placeholder:text-muted-foreground cursor-pointer hover:bg-background hover:border-primary/40 focus:outline-none focus:bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors"
          />
          <span
            className="absolute start-2.5 px-1.5 py-0.5 text-[10px] sm:text-[11px] font-medium text-muted-foreground bg-card border border-border/80 rounded-md shadow-2xs select-none pointer-events-none"
            dir="ltr"
          >
            Ctrl K
          </span>
        </div>
      </div>

      {/* 2. Center: HeaderQuickActions */}
      <div className="flex flex-1 items-center justify-center px-2">
        <HeaderQuickActions />
      </div>

      {/* 3. End: Quick Search on mobile, Year, Utilities, User */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenPalette}
          className="flex md:hidden size-9 rounded-xl border border-border/70 bg-card text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors items-center justify-center shadow-3xs"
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
              className="relative flex items-center gap-2 rounded-xl p-1 sm:pe-2.5 sm:ps-1 hover:bg-muted/70 transition-colors focus-visible:ring-2 focus-visible:ring-ring border border-transparent hover:border-border/60"
            >
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-primary font-bold text-xs ring-1 ring-primary/20 shadow-2xs uppercase">
                <span className="text-xs font-semibold">{initialsOf(session.user.fullName)}</span>
              </div>
              <div className="hidden md:flex flex-col text-start leading-tight">
                <span className="text-xs font-semibold text-foreground line-clamp-1">{session.user.fullName}</span>
                <span className="text-[10px] text-muted-foreground mt-0.5">
                  {session.user.role === 'ADMIN' ? 'مدير النظام' : 'مستشار التوجيه'}
                </span>
              </div>
              <ChevronDown className="hidden md:block size-3.5 text-muted-foreground/70" aria-hidden="true" />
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
            {session.user.role === 'ADVISER' && (
              <DropdownMenuItem asChild>
                <Link href="/establishment" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium">
                  <Building2 className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  <span>إعدادات المؤسسة</span>
                </Link>
              </DropdownMenuItem>
            )}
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
    <div className="min-h-screen bg-canvas text-foreground flex flex-col overflow-x-hidden">
      {/* 1. Full-width Persistent Topbar */}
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

      {/* 2. Main Shell (Sidebar + Content) */}
      <div className="flex flex-1 min-h-[calc(100vh-4rem)] relative">
        <aside
          data-shell
          className="hidden shrink-0 border-s border-border bg-card lg:block sticky top-16 right-0 z-20 h-[calc(100vh-4rem)]"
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

        <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 p-4 lg:p-6 max-w-[1440px] mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
