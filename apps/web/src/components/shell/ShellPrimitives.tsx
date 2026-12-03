'use client';

import { type MenuItem, type SessionInfo, UserRole } from '@oriachad/shared';
import { Building2, ChevronDown, GraduationCap, HelpCircle, Info, LogOut, User } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode, RefObject } from 'react';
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
import { logout } from '@/lib/session';
import { AboutDialog } from './AboutDialog';
import { Sidebar } from './sidebar';
import { SlimSidebar } from './SlimSidebar';

function initialsOf(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('');
}

export function BrandMark() {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground shadow-xs ring-1 ring-primary/20">
      <GraduationCap aria-hidden="true" className="size-5" />
    </span>
  );
}

export function Brand({ href = '/', subtitle = 'منصة التوجيه المدرسي' }: { href?: string; subtitle?: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 rounded-xl transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring select-none"
    >
      <BrandMark />
      <div className="flex flex-col text-start">
        <span translate="no" className="font-display text-base font-bold tracking-tight text-foreground leading-tight">
          أوريٌاشاد
        </span>
        <span className="text-[11px] text-muted-foreground leading-tight hidden sm:block">
          {subtitle}
        </span>
      </div>
    </Link>
  );
}

export function ShellLoadingSkeleton() {
  return (
    <div aria-live="polite" aria-busy="true" className="space-y-3 p-8">
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-56 w-full" />
      <span className="sr-only">جارٍ التحميل…</span>
    </div>
  );
}

export function UserAccountMenu({
  session,
  showEstablishmentLink,
}: {
  session: SessionInfo;
  showEstablishmentLink: boolean;
}) {
  const roleLabel = session.user.role === UserRole.ADMIN ? 'مدير النظام' : 'مستشار التوجيه';

  return (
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
            <span className="text-[10px] text-muted-foreground mt-0.5">{roleLabel}</span>
          </div>
          <ChevronDown className="hidden md:block size-3.5 text-muted-foreground/70" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 p-1.5 rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
        <div className="p-2 border-b border-border/60 mb-1">
          <p className="text-xs font-bold text-foreground line-clamp-1">{session.user.fullName}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1.5">
            <span className="inline-block size-1.5 rounded-full bg-emerald-500" />
            <span>{roleLabel}</span>
          </p>
        </div>
        <DropdownMenuItem asChild>
          <Link href="/profile" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium">
            <User className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span>الملف الشخصي</span>
          </Link>
        </DropdownMenuItem>
        {showEstablishmentLink && (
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
  );
}

/** Shared RTL shell frame: fixed topbar slot, fixed slim desktop sidebar, mobile drawer, and scrollable main landmark. */
export function ShellFrame({
  items,
  header,
  banners,
  drawerOpen,
  setDrawerOpen,
  menuButtonRef,
  afterMain,
  fullBleed = false,
  children,
}: {
  items: MenuItem[];
  header: ReactNode;
  banners?: ReactNode;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
  afterMain?: ReactNode;
  fullBleed?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="h-screen overflow-hidden bg-canvas text-foreground flex flex-col print:h-auto print:overflow-visible">
      <div data-shell className="shrink-0 z-30">
        {header}
        {banners}
      </div>

      <div className="flex flex-1 min-h-0 overflow-hidden relative print:overflow-visible">
        <aside
          data-shell
          className="hidden shrink-0 border-s border-border bg-card lg:flex lg:flex-col h-full overflow-hidden z-20"
        >
          <SlimSidebar items={items} className="h-full" />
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

        {afterMain}

        <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden print:overflow-visible">
          <main
            id="main-content"
            tabIndex={-1}
            className={
              fullBleed
                ? 'min-h-full w-full'
                : 'p-4 lg:p-6 max-w-[1440px] mx-auto w-full'
            }
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
