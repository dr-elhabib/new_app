'use client';

import { useEffect, useMemo, useState } from 'react';
import type { HelpArticleView } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { Markdown } from '@/components/help/Markdown';
import { apiFetch } from '@/lib/api';

export default function HelpCentrePage() {
  const [all, setAll] = useState<HelpArticleView[]>([]);
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<HelpArticleView[] | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  useEffect(() => {
    const qs = selectedCategory ? `?category=${encodeURIComponent(selectedCategory)}` : '';
    apiFetch<HelpArticleView[]>(`/help/all${qs}`)
      .then((data) => {
        setAll(data);
        if (availableCategories.length === 0 && !selectedCategory) {
          setAvailableCategories(Array.from(new Set(data.map((a) => a.category))));
        }
      })
      .catch(() => undefined);
  }, [selectedCategory, availableCategories.length]);

  // Search on the server so Arabic spelling variants match the same way everywhere.
  useEffect(() => {
    if (!q.trim()) {
      setFound(null);
      return;
    }
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q });
      if (selectedCategory) params.set('category', selectedCategory);
      apiFetch<HelpArticleView[]>(`/help/search?${params.toString()}`)
        .then(setFound)
        .catch(() => setFound([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [q, selectedCategory]);

  const categories = useMemo(
    () => (availableCategories.length > 0 ? availableCategories : Array.from(new Set(all.map((a) => a.category)))),
    [availableCategories, all],
  );
  const shown = found ?? all;

  const byCategory = useMemo(() => {
    const m = new Map<string, HelpArticleView[]>();
    for (const a of shown) m.set(a.category, [...(m.get(a.category) ?? []), a]);
    return [...m];
  }, [shown]);

  const filterOptions = categories.map((cat) => ({
    id: cat,
    label: cat,
    active: selectedCategory === cat,
  }));

  const activeFilters = selectedCategory
    ? [{ id: selectedCategory, label: `الفئة: ${selectedCategory}` }]
    : [];

  const handleFilterToggle = (id: string) => {
    setSelectedCategory(selectedCategory === id ? null : id);
  };

  const handleFilterRemove = () => {
    setSelectedCategory(null);
  };

  return (
    <div className="space-y-4">
      <h1 className="sr-only">مركز المساعدة</h1>
      <ControlPanel
        breadcrumbs={[{ label: 'مركز المساعدة' }]}
        searchQuery={q}
        onSearchChange={setQ}
        searchPlaceholder="ابحث في أدلة المساعدة: شطب، استيراد، اعتماد، تشخيص..."
        filterOptions={filterOptions}
        onFilterToggle={handleFilterToggle}
        activeFilters={activeFilters}
        onFilterRemove={handleFilterRemove}
      />

      {found !== null && found.length === 0 && (
        <p className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
          لا توجد نتائج مطابقة لـ «{q}».
        </p>
      )}

      {byCategory.map(([category, articles]) => (
        <section key={category} className="space-y-2">
          <h2 className="text-xs font-bold text-muted-foreground px-1">{category}</h2>
          <ul className="divide-y divide-border border border-border rounded-xl bg-card shadow-2xs overflow-hidden">
            {articles.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  aria-expanded={openId === a.id}
                  onClick={() => setOpenId(openId === a.id ? null : a.id)}
                  className="w-full p-4 text-start font-medium text-foreground hover:bg-muted/40 transition-colors flex items-center justify-between"
                >
                  <span className="text-sm font-semibold">{a.titleAr}</span>
                  <span className="text-xs text-muted-foreground">{openId === a.id ? '▲' : '▼'}</span>
                </button>
                {openId === a.id && (
                  <div className="px-6 pb-6 pt-2 border-t border-border/50 text-xs leading-relaxed">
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
