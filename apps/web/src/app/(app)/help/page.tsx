'use client';

import { useEffect, useMemo, useState } from 'react';
import type { HelpArticleView } from '@oriachad/shared';
import { Markdown } from '@/components/help/Markdown';
import { apiFetch } from '@/lib/api';

export default function HelpCentrePage() {
  const [all, setAll] = useState<HelpArticleView[]>([]);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<HelpArticleView[] | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);

  useEffect(() => {
    apiFetch<HelpArticleView[]>('/help/all')
      .then(setAll)
      .catch(() => undefined);
  }, []);

  // Search on the server so Arabic spelling variants match the same way everywhere.
  useEffect(() => {
    if (!q.trim()) {
      setFound(null);
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<HelpArticleView[]>(`/help/search?q=${encodeURIComponent(q)}`)
        .then(setFound)
        .catch(() => setFound([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  const shown = found ?? all;
  const byCategory = useMemo(() => {
    const m = new Map<string, HelpArticleView[]>();
    for (const a of shown) m.set(a.category, [...(m.get(a.category) ?? []), a]);
    return [...m];
  }, [shown]);

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      <h1 className="text-2xl font-bold border-b pb-4">مركز المساعدة</h1>
      <input
        type="search"
        aria-label="ابحث في المساعدة"
        placeholder="ابحث: شطب، استيراد، اعتماد..."
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="w-full border rounded-md p-3 bg-background"
      />
      {found !== null && found.length === 0 && (
        <p className="p-8 text-center text-sm text-muted-foreground border border-dashed rounded-md">
          لا نتائج لـ «{q}».
        </p>
      )}
      {byCategory.map(([category, articles]) => (
        <section key={category} className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground">{category}</h2>
          <ul className="divide-y border rounded-lg bg-card">
            {articles.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  aria-expanded={openId === a.id}
                  onClick={() => setOpenId(openId === a.id ? null : a.id)}
                  className="w-full p-4 text-start font-medium hover:bg-muted/40"
                >
                  {a.titleAr}
                </button>
                {openId === a.id && (
                  <div className="px-4 pb-4">
                    <Markdown source={a.bodyMd} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
