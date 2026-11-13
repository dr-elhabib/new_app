'use client';

import type { PrintHeader } from '@oriachad/shared';
import type { ReactNode } from 'react';
import './print.css';

export interface PrintLayoutProps {
  header: PrintHeader;
  children: ReactNode;
}

export function PrintLayout({ header, children }: PrintLayoutProps) {
  return (
    <div className="mx-auto w-full max-w-5xl bg-white p-6 print:p-0">
      {/* Controls hidden in print */}
      <div className="no-print mb-6 flex justify-end">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
            />
          </svg>
          طباعة
        </button>
      </div>

      {/* Official Ministry Header Block */}
      <header className="mb-6 text-center font-arabic">
        <p className="text-base font-bold leading-tight">الجمهورية الجزائرية الديمقراطية الشعبية</p>
        <p className="text-sm font-semibold leading-tight">وزارة التربية الوطنية</p>
        <p className="text-sm leading-tight">مديرية التربية لولاية {header.wilaya}</p>

        <div className="mt-4 flex items-center justify-between text-sm font-medium">
          <div className="flex items-center gap-3">
            {header.logoUrl && (
              <img
                src={header.logoUrl}
                alt="شعار المؤسسة"
                className="h-12 w-12 object-contain"
              />
            )}
            <span className="text-start">{header.establishmentName}</span>
          </div>
          <span className="text-end">السنة الدراسية: {header.schoolYearLabel}</span>
        </div>


        <h1 className="mt-6 text-center text-lg font-bold underline underline-offset-4">
          {header.documentTitle}
        </h1>
      </header>

      {/* Document Body */}
      <main className="w-full font-arabic">{children}</main>
    </div>
  );
}
