'use client';

import { menuFor, type SessionInfo } from '@oriachad/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';
import { getSelectedYearId, logout, useSession } from '@/lib/session';
import { HelpButton } from '../help/HelpButton';
import { AboutDialog } from './AboutDialog';
import { NotificationBell } from './NotificationBell';
import { Sidebar } from './sidebar';
import { YearSelector } from './YearSelector';

function Header({ session, onMenu }: { session: SessionInfo; onMenu: () => void }) {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenu}
          aria-label="فتح القائمة"
          className="rounded-md border border-slate-300 px-2 py-1 lg:hidden"
        >
          ☰
        </button>
        <Link href="/profile" className="font-semibold text-brand hover:underline">
          {session.user.fullName}
        </Link>
      </div>
      <div className="flex items-center gap-3">
        <NotificationBell />
        <HelpButton />
        <YearSelector currentYearId={session.currentYearId} />
        <AboutDialog />
        <button
          type="button"
          onClick={() => void logout()}
          className="text-sm text-slate-600 underline"
        >
          تسجيل الخروج
        </button>
      </div>
    </header>
  );
}

/** RTL shell: fixed sidebar on large screens, drawer below `lg`. */
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { session } = useSession();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (session && session.user.status !== 'ACTIVE') router.replace('/pending');
  }, [session, router]);

  if (!session || session.user.status !== 'ACTIVE') {
    return <div className="p-8 text-center text-slate-500">...</div>;
  }

  const items = menuFor(session.user.role, session.user.schoolType);
  const selectedYear = getSelectedYearId();
  const readOnly = selectedYear !== null && selectedYear !== session.currentYearId;

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside
        data-shell
        className="hidden w-60 shrink-0 border-e border-slate-200 bg-white p-4 lg:block"
      >
        <Sidebar items={items} />
      </aside>
      {drawerOpen && (
        <div data-shell className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="إغلاق القائمة"
            className="absolute inset-0 bg-black/30"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="absolute inset-y-0 start-0 w-64 bg-white p-4 shadow-lg">
            <Sidebar items={items} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <div data-shell>
          <Header session={session} onMenu={() => setDrawerOpen(true)} />
          {readOnly && (
            <p className="bg-amber-50 px-4 py-2 text-center text-sm text-amber-800">
              سنة سابقة — قراءة فقط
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

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
