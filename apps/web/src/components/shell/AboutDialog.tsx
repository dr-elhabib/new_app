'use client';

import { useEffect, useState } from 'react';
import type { AboutInfo } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

/** "عن التطبيق": version, build time and the changelog. */
export function AboutDialog() {
  const [open, setOpen] = useState(false);
  const [about, setAbout] = useState<AboutInfo | null>(null);

  useEffect(() => {
    if (open && !about)
      apiFetch<AboutInfo>('/about')
        .then(setAbout)
        .catch(() => undefined);
  }, [open, about]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm text-slate-600 underline"
      >
        عن التطبيق
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="عن التطبيق"
        >
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <h2 className="text-lg font-bold">أوريّاشاد 2</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق"
                className="text-slate-500 hover:text-slate-900"
              >
                ×
              </button>
            </div>
            {about ? (
              <>
                <p className="mt-1 text-sm text-muted-foreground">
                  الإصدار <span className="font-mono">{about.version}</span>
                  {about.builtAt && <> · بُني في {about.builtAt}</>}
                </p>
                <h3 className="mt-4 font-semibold">ما الجديد</h3>
                <ul className="mt-2 space-y-4">
                  {about.changelog.map((c) => (
                    <li key={c.version}>
                      <div className="text-sm font-medium">
                        <span className="font-mono">{c.version}</span> — {c.date}
                      </div>
                      <ul className="mt-1 list-disc space-y-1 ps-5 text-sm">
                        {c.itemsAr.map((it, i) => (
                          <li key={i}>{it}</li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">جاري التحميل...</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
