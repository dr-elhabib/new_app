'use client';

import { logout, useSession } from '@/lib/session';

const STATUS_TEXT: Record<string, string> = {
  PENDING: 'حسابك قيد المراجعة. ستصلك رسالة عند تفعيله.',
  REJECTED: 'تم رفض طلب التسجيل.',
};

/** Where accounts that are not active yet land after signing in. */
export default function PendingPage() {
  const { session } = useSession();
  const status = session?.user.status;
  return (
    <main className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="mb-4 text-2xl font-bold text-brand">حالة الحساب</h1>
      {session && (
        <p className="text-slate-700">{STATUS_TEXT[status ?? ''] ?? 'حسابك مفعّل.'}</p>
      )}
      <button onClick={() => void logout()} className="mt-8 text-sm text-brand underline">
        تسجيل الخروج
      </button>
    </main>
  );
}
