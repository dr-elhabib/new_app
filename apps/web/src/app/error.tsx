'use client';

import { ErrorCode, errorMessagesAr } from '@oriachad/shared';
import { useEffect } from 'react';
import { telemetryService } from '@/services/telemetry.service';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    telemetryService.reportClientError({
      message: error.message,
      stack: error.stack,
      route: typeof window !== 'undefined' ? window.location.pathname : undefined,
    });
  }, [error]);

  return (
    <div
      className="flex min-h-[50vh] flex-col items-center justify-center p-6 text-center font-arabic"
      dir="rtl"
    >
      <div className="rounded-xl border border-red-200 bg-red-50/50 p-8 shadow-sm">
        <h2 className="text-lg font-bold text-red-800">{errorMessagesAr[ErrorCode.UNKNOWN]}</h2>
        <p className="mt-2 text-sm text-red-600">تم تسجيل الخطأ وسيتم التحقق منه تلقائياً.</p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 inline-flex items-center rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
        >
          إعادة المحاولة
        </button>
      </div>
    </div>
  );
}
