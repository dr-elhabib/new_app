'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type HelpArticleView, screenKeyFor } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { Markdown } from './Markdown';

/** "؟" in the header: opens the article of the current page in a side drawer. */
export function HelpButton() {
  const pathname = usePathname();
  const screenKey = screenKeyFor(pathname);
  const [open, setOpen] = useState(false);
  const [article, setArticle] = useState<HelpArticleView | null>(null);
  const [error, setError] = useState(false);

  // A different page means a different article.
  useEffect(() => {
    setArticle(null);
    setError(false);
  }, [screenKey]);

  useEffect(() => {
    if (!open || !screenKey || article) return;
    apiFetch<HelpArticleView>(`/help?screenKey=${encodeURIComponent(screenKey)}`)
      .then(setArticle)
      .catch(() => setError(true));
  }, [open, screenKey, article]);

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
        aria-label="مساعدة حول هذه الصفحة"
        className="size-9 rounded-xl border border-border/70 bg-card text-sm font-bold text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-all shadow-3xs flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        ؟
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="المساعدة">
          <button
            type="button"
            aria-label="إغلاق المساعدة"
            className="flex-1 bg-black/50 backdrop-blur-xs"
            onClick={() => setOpen(false)}
          />
          <aside className="w-full max-w-md flex flex-col bg-card border-s border-border shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/20 px-6 py-4 shrink-0">
              <h2 className="text-base font-bold text-foreground">{article?.titleAr ?? 'المساعدة'}</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق"
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-0.5 rounded-md hover:bg-muted transition-colors"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 text-xs leading-relaxed space-y-4">
              {article ? (
                <Markdown source={article.bodyMd} />
              ) : error || !screenKey ? (
                <p className="text-xs text-muted-foreground">لا توجد مقالة مساعدة مخصصة لهذه الصفحة بعد.</p>
              ) : (
                <p className="text-xs text-muted-foreground">جاري تحميل دليل المساعدة…</p>
              )}
            </div>
            <div className="border-t border-border bg-muted/20 px-6 py-3.5 shrink-0">
              <Link
                href="/help"
                onClick={() => setOpen(false)}
                className="text-xs text-primary font-semibold hover:underline block"
              >
                الانتقال إلى مركز المساعدة الكامل ←
              </Link>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
