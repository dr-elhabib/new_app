'use client';

import { menuFor, type SessionInfo, UserRole } from '@oriachad/shared';
import { Menu, Search } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { CommandPalette } from '@/components/odoo/CommandPalette';
import { Button } from '@/components/ui/button';
import { installErrorLog } from '@/lib/helpdesk/error-log';
import { setCaptureLevel } from '@/lib/helpdesk/request-log';
import { getSelectedYearId, useSession } from '@/lib/session';
import { helpdeskService } from '@/services/helpdesk.service';
import { HelpButton } from '../help/HelpButton';
import { SupportFloatingWidget } from '../helpdesk/SupportFloatingWidget';
import { AboutDialog } from './AboutDialog';
import { AnnouncementPopup } from '../announcements/AnnouncementPopup';
import { HeaderQuickActions } from './HeaderQuickActions';
import { NotificationBell } from './NotificationBell';
import { Brand, ShellFrame, ShellLoadingSkeleton, UserAccountMenu } from './ShellPrimitives';
import { YearSelector } from './YearSelector';

function AdviserHeader({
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
        <Brand href="/" subtitle="منصة التوجيه المدرسي" />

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

        <UserAccountMenu session={session} showEstablishmentLink={session.user.role === UserRole.ADVISER} />
      </div>
    </header>
  );
}

/** Presentational/interactive AppShell view taking an already-resolved session. */
export function AppShellView({
  session,
  children,
}: {
  session: SessionInfo | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const fullBleed =
    (pathname?.startsWith('/planning/journal/typst') || pathname?.startsWith('/documents/studio')) ?? false;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const uninstall = installErrorLog();
    helpdeskService
      .config()
      .then((cfg) => setCaptureLevel(cfg.captureLevel))
      .catch(() => {});
    return uninstall;
  }, []);

  useEffect(() => {
    if (!session) return;
    if (session.user.status !== 'ACTIVE') {
      router.replace('/pending');
      return;
    }
    if (session.user.role === UserRole.ADMIN) {
      router.replace('/admin');
    }
  }, [session, router]);

  if (!session || session.user.status !== 'ACTIVE' || session.user.role === UserRole.ADMIN) {
    return <ShellLoadingSkeleton />;
  }

  const items = menuFor(session.user.role, session.user.schoolType);
  const selectedYear = getSelectedYearId();
  const isPastYear = selectedYear !== null && selectedYear !== session.currentYearId;
  const canEditPastYears = Boolean(session.user?.canEditPastYears);
  const readOnly = isPastYear && !canEditPastYears;

  const banners = (
    <>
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
    </>
  );

  return (
    <ShellFrame
      items={items}
      fullBleed={fullBleed}
      drawerOpen={drawerOpen}
      setDrawerOpen={setDrawerOpen}
      menuButtonRef={menuButtonRef}
      banners={banners}
      afterMain={
        <>
          <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
          <AnnouncementPopup />
          <SupportFloatingWidget session={session} />
        </>
      }
      header={
        <AdviserHeader
          session={session}
          onMenu={() => setDrawerOpen(true)}
          onOpenPalette={() => setPaletteOpen(true)}
          menuButtonRef={menuButtonRef}
        />
      }
    >
      {children}
    </ShellFrame>
  );
}

/** RTL shell for ADVISER users: fixed sidebar on large screens, drawer below `lg`. */
export function AppShell({ children }: { children: ReactNode }) {
  const { session } = useSession();
  return <AppShellView session={session}>{children}</AppShellView>;
}
