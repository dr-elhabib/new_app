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
        className="h-8 w-8 rounded-full border border-slate-300 text-sm font-semibold text-slate-600 hover:bg-slate-100"
      >
        ؟
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="المساعدة">
          <button type="button" aria-label="إغلاق المساعدة" className="flex-1 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="w-full max-w-md overflow-y-auto bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b pb-3">
              <h2 className="text-lg font-bold">{article?.titleAr ?? 'المساعدة'}</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="إغلاق" className="text-slate-500 hover:text-slate-900">
                ×
              </button>
            </div>
            <div className="mt-4">
              {article ? (
                <Markdown source={article.bodyMd} />
              ) : error || !screenKey ? (
                <p className="text-sm text-muted-foreground">لا توجد مقالة لهذه الصفحة بعد.</p>
              ) : (
                <p className="text-sm text-muted-foreground">جاري التحميل...</p>
              )}
            </div>
            <Link href="/help" onClick={() => setOpen(false)} className="mt-6 block text-sm underline">
              مركز المساعدة
            </Link>
          </aside>
        </div>
      )}
    </>
  );
}
