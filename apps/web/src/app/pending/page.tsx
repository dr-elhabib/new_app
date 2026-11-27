'use client';

import { useEffect, useState } from 'react';
import { type AccountStatusView } from '@oriachad/shared';
import { logout } from '@/lib/session';
import { authService } from '@/services/auth.service';

export default function PendingPage() {
  const [statusView, setStatusView] = useState<AccountStatusView | null>(null);

  useEffect(() => {
    authService
      .status()
      .then(setStatusView)
      .catch(() => {});
  }, []);

  const isRejected = statusView?.status === 'REJECTED';

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="mb-4 text-2xl font-bold text-brand">حالة الحساب</h1>

      {statusView && (
        <div className="space-y-4 rounded-lg bg-white p-6 shadow text-slate-800">
          <p className="text-lg font-medium">{statusView.establishmentName}</p>

          {statusView.status === 'PENDING' && (
            <p className="text-slate-600">
              حسابك قيد المراجعة من قبل الإدارة. ستصلك رسالة بريد إلكتروني فور تفعيل الحساب.
            </p>
          )}

          {isRejected && (
            <div className="rounded bg-rose-50 p-4 text-start text-sm text-rose-700">
              <p className="font-semibold mb-1">تم رفض طلب التسجيل للسبب التالي:</p>
              <p>{statusView.rejectionReason ?? 'سبب غير محدد'}</p>
            </div>
          )}
        </div>
      )}

      <button onClick={() => void logout()} className="mt-8 text-sm text-brand underline">
        تسجيل الخروج
      </button>
    </main>
  );
}
