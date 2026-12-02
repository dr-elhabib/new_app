'use client';

import { UserRole } from '@oriachad/shared';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useSession } from '@/lib/session';

/** Minimal layout for the standalone Document Studio: auth guard only, no app shell. */
export default function StudioLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { session } = useSession();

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
    return (
      <div dir="rtl" className="flex h-screen items-center justify-center bg-[#F6F5F1] p-12">
        <p className="text-sm font-medium text-slate-600">جارٍ التحقق من الجلسة…</p>
      </div>
    );
  }

  return <>{children}</>;
}
