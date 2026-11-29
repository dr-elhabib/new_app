'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { HelpArticleInput, HelpArticleView } from '@oriachad/shared';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { ListPage, type ListPageAlertMessage, type ListPageColumn } from '@/components/list-page';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { adminHelpService } from '@/services/admin-help.service';

const PAGE_SIZE = 20;

const empty: HelpArticleInput = {
  screenKey: null,
  slug: '',
  titleAr: '',
  bodyMd: '',
  category: 'عام',
  keywords: [],
  supportUrl: null,
};

export default function AdminHelpPage() {
  const [articles, setArticles] = useState<HelpArticleView[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<HelpArticleInput | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [msg, setMsg] = useState<ListPageAlertMessage | null>(null);
  const [articleToRemove, setArticleToRemove] = useState<HelpArticleView | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'GENERAL' | 'SCREEN'>('ALL');
  const [sortBy, setSortBy] = useState<string>('category');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    setLoading(true);
    adminHelpService
      .list({ type: typeFilter, q: search, sortBy, sortOrder })
      .then((rows) => {
        setArticles(rows);
        setPage(1);
      })
      .catch((e: unknown) =>
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل التحميل.' }),
      )
      .finally(() => setLoading(false));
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
      supportUrl: a.supportUrl ?? null,
    });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const payload: HelpArticleInput = {
      ...draft,
      supportUrl: draft.supportUrl?.trim() || null,
    };
    try {
      if (editingId) {
        await adminHelpService.update(editingId, payload);
      } else {
        await adminHelpService.create(payload);
      }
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
      await adminHelpService.remove(articleToRemove.id);
      setArticleToRemove(null);
      setMsg({ type: 'ok', text: 'تم حذف المقالة بنجاح.' });
      load();
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشل حذف المقالة.' });
    }
  };

  const pagedArticles = useMemo(
    () => articles.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [articles, page],
  );

  const columns: ListPageColumn<HelpArticleView>[] = [
    {
      key: 'titleAr',
      label: 'العنوان',
      sortable: true,
      render: (item) => (
        <button
          type="button"
          onClick={() => edit(item)}
          className="font-semibold text-foreground text-start hover:text-primary hover:underline transition-colors"
        >
          {item.titleAr}
        </button>
      ),
    },
    {
      key: 'category',
      label: 'الفئة',
      sortable: true,
      render: (item) => (
        <span className="inline-block rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
          {item.category}
        </span>
      ),
    },
    {
      key: 'screenKey',
      label: 'مفتاح الصفحة (screenKey)',
      sortable: true,
      render: (item) => (
        <span className="font-mono text-xs text-muted-foreground" dir="ltr">
          {item.screenKey ?? '—'}
        </span>
      ),
    },
    {
      key: 'supportUrl',
      label: 'رابط الفيديو / الدعم',
      render: (item) =>
        item.supportUrl ? (
          <a
            href={item.supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-primary hover:bg-muted transition-colors"
          >
            <ExternalLink className="size-3" aria-hidden="true" />
            <span>فتح الرابط</span>
          </a>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      headerClassName: 'text-end',
      cellClassName: 'text-end',
      render: (item) => (
        <ListPage.RowActions
          primary={{
            label: 'تعديل',
            onClick: () => edit(item),
            icon: <Pencil className="size-3.5 text-slate-400" aria-hidden="true" />,
          }}
          menuItems={[
            {
              label: 'حذف',
              onClick: () => setArticleToRemove(item),
              icon: <Trash2 className="size-3.5" aria-hidden="true" />,
              variant: 'danger',
            },
          ]}
        />
      ),
    },
  ];

  const openCreateModal = () => {
    setEditingId(null);
    setDraft(empty);
  };

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'تحرير المساعدة' },
        ]}
        title="مقالات المساعدة والدليل"
        subtitle="إدارة مقالات المساعدة التفاعلية والتوجيهات السياقية المرتبطة بشاشات النظام."
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>مقالة عامة</span>
          </button>
        }
      />

      <ListPage.Alert message={msg} onDismiss={() => setMsg(null)} />

      <ListPage.Card>
        <ListPage.Toolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="بحث في مقالات المساعدة أو الشاشة…"
          quickFilters={[
            { id: 'ALL', label: 'الكل' },
            { id: 'GENERAL', label: 'مقالات عامة' },
            { id: 'SCREEN', label: 'مرتبطة بشاشة' },
          ]}
          activeQuickFilter={typeFilter}
          onQuickFilterChange={(id) => setTypeFilter(id as 'ALL' | 'GENERAL' | 'SCREEN')}
        />

        <ListPage.Table
          columns={columns}
          items={pagedArticles}
          getRowKey={(item) => item.id}
          loading={loading}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={(col, dir) => {
            setSortBy(col);
            setSortOrder(dir);
          }}
          emptyMessage="لا توجد مقالات مساعدة مسجلة."
        />

        {!loading && articles.length > PAGE_SIZE && (
          <ListPage.Pagination
            page={page}
            limit={PAGE_SIZE}
            total={articles.length}
            onPageChange={setPage}
          />
        )}
      </ListPage.Card>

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
                  <label htmlFor="help-support-url" className="block text-xs font-semibold text-foreground mb-1">
                    رابط الفيديو أو الدعم (اختياري)
                  </label>
                  <input
                    id="help-support-url"
                    type="url"
                    dir="ltr"
                    value={draft.supportUrl ?? ''}
                    onChange={(e) => setDraft({ ...draft, supportUrl: e.target.value || null })}
                    placeholder="https://youtube.com/... أو /files/guide.pdf"
                    className="block w-full rounded-md border border-input bg-background p-2 text-xs font-mono shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  />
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
    </ListPage>
  );
}
