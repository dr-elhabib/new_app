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
        className="text-xs text-muted-foreground hover:text-foreground underline transition-colors"
      >
        عن التطبيق
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="عن التطبيق"
        >
          <div className="w-full max-w-lg max-h-[86vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-foreground">أوريّاشاد 2</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق"
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
              {about ? (
                <>
                  <p className="text-xs text-muted-foreground">
                    الإصدار <span className="font-mono font-semibold text-foreground">{about.version}</span>
                    {about.builtAt && <> · بُني في {about.builtAt}</>}
                  </p>
                  <h3 className="text-xs font-bold text-foreground pt-2 border-t border-border">
                    سجل التحديثات وما الجديد
                  </h3>
                  <ul className="space-y-4">
                    {about.changelog.map((c) => (
                      <li key={c.version} className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-2">
                        <div className="text-xs font-semibold text-foreground flex items-center justify-between">
                          <span className="font-mono text-primary font-bold">v{c.version}</span>
                          <span className="text-[11px] text-muted-foreground">{c.date}</span>
                        </div>
                        <ul className="list-disc space-y-1 ps-4 text-xs text-muted-foreground leading-relaxed">
                          {c.itemsAr.map((it, i) => (
                            <li key={i}>{it}</li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">جاري التحميل…</p>
              )}
            </div>
            <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-4 text-xs font-medium text-foreground hover:bg-muted transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
