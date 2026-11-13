'use client';

import { useEffect, useState } from 'react';
import type { AccountStatusView } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { logout } from '@/lib/session';

export default function PendingPage() {
  const [statusView, setStatusView] = useState<AccountStatusView | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  const loadStatus = () => {
    apiFetch<AccountStatusView>('/auth/status')
      .then(setStatusView)
      .catch(() => {});
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadError(null);
    setUploadSuccess(false);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/files?kind=ATTESTATION', {
        method: 'POST',
        headers: { 'x-oriachad': '1' },
        credentials: 'include',
        body: formData,
      });

      if (!res.ok) {
        throw new Error('فشل رفع الملف. تأكد من نوعه (PDF أو صورة) وحجمه.');
      }

      const fileRecord = (await res.json()) as { id: number };
      await apiFetch('/auth/attestation', {
        method: 'PUT',
        body: JSON.stringify({ fileId: fileRecord.id }),
      });

      setUploadSuccess(true);
      loadStatus();
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'فشل رفع الشهادة');
    } finally {
      setUploading(false);
    }
  };

  const isRejected = statusView?.status === 'REJECTED';
  const needsAttestation = !statusView?.hasAttestation || isRejected;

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

          {statusView.hasAttestation && !isRejected && (
            <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-700">
              ✓ تم إرفاق شهادة العمل بنجاح.
            </div>
          )}

          {needsAttestation && (
            <div className="mt-6 border-t pt-4 text-start">
              <label className="mb-2 block text-sm font-medium text-slate-700">
                {isRejected
                  ? 'إعادة رفع شهادة العمل (PDF أو صورة)'
                  : 'رفع شهادة العمل (PDF أو صورة)'}
              </label>
              <input
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                onChange={handleFileUpload}
                disabled={uploading}
                className="w-full text-sm text-slate-600 file:me-4 file:rounded file:border-0 file:bg-brand file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-brand-dark"
              />
              {uploading && <p className="mt-2 text-xs text-slate-500">جاري الرفع...</p>}
              {uploadSuccess && (
                <p className="mt-2 text-xs text-emerald-600">تم رفع الشهادة وإعادة تقديم الطلب.</p>
              )}
              {uploadError && <p className="mt-2 text-xs text-rose-600">{uploadError}</p>}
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
