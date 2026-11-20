'use client';

import { useCallback, useEffect, useState } from 'react';
import type { HelpArticleInput, HelpArticleView } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { apiFetch } from '@/lib/api';

const empty: HelpArticleInput = {
  screenKey: null,
  slug: '',
  titleAr: '',
  bodyMd: '',
  category: 'عام',
  keywords: [],
};

type HelpListItem = Omit<HelpArticleView, 'id'> & { id: string };

export default function AdminHelpPage() {
  const [articles, setArticles] = useState<HelpArticleView[]>([]);
  const [draft, setDraft] = useState<HelpArticleInput | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [articleToRemove, setArticleToRemove] = useState<HelpArticleView | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'GENERAL' | 'SCREEN'>('ALL');
  const [sortBy, setSortBy] = useState<string>('category');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (typeFilter !== 'ALL') params.set('type', typeFilter);
    if (search.trim()) params.set('q', search.trim());
    if (sortBy) params.set('sortBy', sortBy);
    if (sortOrder) params.set('sortOrder', sortOrder);
    const qs = params.toString() ? `?${params.toString()}` : '';

    apiFetch<HelpArticleView[]>(`/admin/help${qs}`)
      .then(setArticles)
      .catch((e: unknown) =>
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل التحميل.' }),
      );
  }, [typeFilter, search, sortBy, sortOrder]);

  useEffect(load, [load]);

  const edit = (a: HelpArticleView) => {
    setEditingId(a.id);
    setDraft({
      screenKey: a.screenKey,
      slug: a.slug,
      titleAr: a.titleAr,
      bodyMd: a.bodyMd,
      category: a.category,
      keywords: a.keywords,
    });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    try {
      await apiFetch(editingId ? `/admin/help/${editingId}` : '/admin/help', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(draft),
      });
      setDraft(null);
      setEditingId(null);
      setMsg({ type: 'ok', text: 'تم حفظ المقالة بنجاح.' });
      load();
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'تعذّر الحفظ.' });
    }
  };

  const handleRemove = async () => {
    if (!articleToRemove) return;
    try {
      await apiFetch(`/admin/help/${articleToRemove.id}`, { method: 'DELETE' });
      setArticleToRemove(null);
      setMsg({ type: 'ok', text: 'تم حذف المقالة بنجاح.' });
      load();
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشل حذف المقالة.' });
    }
  };

  const columns: OdooListColumn<HelpListItem>[] = [
    {
      key: 'titleAr',
      label: 'العنوان',
      sortable: true,
      render: (_val, item) => (
        <span className="font-semibold text-foreground">{item.titleAr}</span>
      ),
    },
    {
      key: 'category',
      label: 'الفئة',
      sortable: true,
      render: (_val, item) => (
        <span className="inline-block rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
          {item.category}
        </span>
      ),
    },
    {
      key: 'screenKey',
      label: 'مفتاح الصفحة (screenKey)',
      sortable: true,
      render: (_val, item) => (
        <span className="font-mono text-xs text-muted-foreground" dir="ltr">
          {item.screenKey ?? '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, item) => {
        const original = articles.find((a) => String(a.id) === item.id);
        if (!original) return null;
        return (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => edit(original)}
              className="text-xs font-medium text-primary hover:underline"
            >
              تعديل
            </button>
            <span className="text-border">|</span>
            <button
              type="button"
              onClick={() => setArticleToRemove(original)}
              className="text-xs font-medium text-destructive hover:underline"
            >
              حذف
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <ControlPanel
        title="مقالات المساعدة والدليل"
        subtitle="إدارة مقالات المساعدة التفاعلية والتوجيهات السياقية المرتبطة بشاشات النظام."
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'تحرير المساعدة' },
        ]}
        searchPlaceholder="بحث في مقالات المساعدة أو الشاشة…"
        searchQuery={search}
        onSearchChange={setSearch}
        filterOptions={[
          { id: 'GENERAL', label: 'مقالات عامة', active: typeFilter === 'GENERAL' },
          { id: 'SCREEN', label: 'مرتبطة بشاشة', active: typeFilter === 'SCREEN' },
        ]}
        onFilterToggle={(id) => {
          setTypeFilter((prev) => (prev === id ? 'ALL' : (id as 'GENERAL' | 'SCREEN')));
        }}
        activeFilters={
          typeFilter !== 'ALL'
            ? [
                {
                  id: typeFilter,
                  label: typeFilter === 'GENERAL' ? 'مقالات عامة' : 'مرتبطة بشاشة',
                },
              ]
            : []
        }
        onFilterRemove={() => setTypeFilter('ALL')}
        primaryAction={{
          label: '+ مقالة عامة',
          onClick: () => {
            setEditingId(null);
            setDraft(empty);
          },
        }}
      />

      {msg && (
        <div
          role="alert"
          className={`p-4 rounded-xl text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800'
              : 'bg-destructive/10 border-destructive/20 text-destructive'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* Articles Table */}
      <OdooListView<HelpListItem>
        columns={columns}
        data={articles.map((a) => ({ ...a, id: String(a.id) }))}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={(col, dir) => {
          setSortBy(col);
          setSortOrder(dir);
        }}
        emptyMessage="لا توجد مقالات مساعدة مسجلة."
      />

      {/* Edit/Create Article Modal */}
      {draft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-foreground">
                {editingId ? 'تعديل مقالة مساعدة' : 'إضافة مقالة مساعدة جديدة'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  setEditingId(null);
                }}
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <form onSubmit={save} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1">
                      العنوان
                    </label>
                    <input
                      required
                      value={draft.titleAr}
                      onChange={(e) => setDraft({ ...draft, titleAr: e.target.value })}
                      placeholder="عنوان المقالة..."
                      className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1">
                      المعرّف (slug)
                    </label>
                    <input
                      required
                      dir="ltr"
                      pattern="[a-z0-9-]+"
                      value={draft.slug}
                      onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                      placeholder="e.g. students-import"
                      className="block w-full rounded-md border border-input bg-background p-2 text-xs font-mono shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1">
                      الفئة
                    </label>
                    <input
                      required
                      value={draft.category}
                      onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                      placeholder="مثال: التلاميذ أو عام"
                      className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1">
                      مفتاح الصفحة (screenKey - فارغ = مقالة عامة)
                    </label>
                    <input
                      dir="ltr"
                      value={draft.screenKey ?? ''}
                      onChange={(e) => setDraft({ ...draft, screenKey: e.target.value || null })}
                      placeholder="e.g. students or null"
                      className="block w-full rounded-md border border-input bg-background p-2 text-xs font-mono shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-foreground mb-1">
                      كلمات مفتاحية (مفصولة بفاصلة)
                    </label>
                    <input
                      value={draft.keywords.join('، ')}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          keywords: e.target.value
                            .split(/[,،]/)
                            .map((k) => k.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="كلمات للبحث السريع..."
                      className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    المحتوى بتنسيق Markdown
                  </label>
                  <textarea
                    required
                    rows={8}
                    value={draft.bodyMd}
                    onChange={(e) => setDraft({ ...draft, bodyMd: e.target.value })}
                    placeholder="# العنوان&#10;&#10;شرح الإجراء والخطوات..."
                    className="block w-full rounded-md border border-input bg-background p-2.5 text-xs font-mono shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>
              </div>

              <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    setEditingId(null);
                  }}
                  className="rounded-md border border-input bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
                >
                  حفظ المقالة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Article Confirm Dialog */}
      <OdooConfirmDialog
        open={articleToRemove !== null}
        onOpenChange={(open) => !open && setArticleToRemove(null)}
        variant="danger"
        title="حذف مقالة المساعدة"
        description={
          articleToRemove?.screenKey
            ? `هذه المقالة مرتبطة بزر «؟» لشاشة «${articleToRemove.screenKey}». هل أنت متأكد من رغبتك في حذفها نهائياً؟`
            : `هل أنت متأكد من رغبتك في حذف المقالة «${articleToRemove?.titleAr ?? ''}»؟`
        }
        confirmLabel="تأكيد الحذف"
        onConfirm={handleRemove}
      />
    </div>
  );
}
