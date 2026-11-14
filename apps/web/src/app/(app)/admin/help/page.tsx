'use client';

import { useCallback, useEffect, useState } from 'react';
import type { HelpArticleInput, HelpArticleView } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

const empty: HelpArticleInput = {
  screenKey: null,
  slug: '',
  titleAr: '',
  bodyMd: '',
  category: 'عام',
  keywords: [],
};

export default function AdminHelpPage() {
  const [articles, setArticles] = useState<HelpArticleView[]>([]);
  const [draft, setDraft] = useState<HelpArticleInput | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(() => {
    apiFetch<HelpArticleView[]>('/admin/help')
      .then(setArticles)
      .catch((e: unknown) =>
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل التحميل.' }),
      );
  }, []);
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
      setMsg({ type: 'ok', text: 'حُفظت المقالة.' });
      load();
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'تعذّر الحفظ.' });
    }
  };

  const remove = async (a: HelpArticleView) => {
    if (!confirm(a.screenKey ? 'هذه مقالة صفحة: سيفتقدها زر «؟». حذفها؟' : 'حذف هذه المقالة؟'))
      return;
    await apiFetch(`/admin/help/${a.id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between border-b pb-4">
        <h1 className="text-2xl font-bold">تحرير المساعدة</h1>
        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setDraft(empty);
          }}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
        >
          + مقالة عامة
        </button>
      </div>

      {msg && (
        <div
          className={`p-3 rounded-md text-sm border ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-destructive/10 text-destructive border-destructive/20'}`}
        >
          {msg.text}
        </div>
      )}

      {draft && (
        <form onSubmit={save} className="p-5 border rounded-lg bg-card space-y-3 text-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label>
              العنوان
              <input
                required
                value={draft.titleAr}
                onChange={(e) => setDraft({ ...draft, titleAr: e.target.value })}
                className="block w-full mt-1 border rounded p-2 bg-background"
              />
            </label>
            <label>
              المعرّف (slug)
              <input
                required
                dir="ltr"
                pattern="[a-z0-9-]+"
                value={draft.slug}
                onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                className="block w-full mt-1 border rounded p-2 bg-background font-mono"
              />
            </label>
            <label>
              الفئة
              <input
                required
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                className="block w-full mt-1 border rounded p-2 bg-background"
              />
            </label>
            <label>
              مفتاح الصفحة (فارغ = مقالة عامة)
              <input
                dir="ltr"
                value={draft.screenKey ?? ''}
                onChange={(e) => setDraft({ ...draft, screenKey: e.target.value || null })}
                className="block w-full mt-1 border rounded p-2 bg-background font-mono"
              />
            </label>
            <label className="md:col-span-2">
              كلمات مفتاحية (مفصولة بفاصلة)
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
                className="block w-full mt-1 border rounded p-2 bg-background"
              />
            </label>
          </div>
          <label className="block">
            النص (Markdown بسيط: # عنوان، - بند، **غامق**)
            <textarea
              required
              rows={8}
              value={draft.bodyMd}
              onChange={(e) => setDraft({ ...draft, bodyMd: e.target.value })}
              className="block w-full mt-1 border rounded p-2 bg-background"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setEditingId(null);
              }}
              className="px-3 py-1.5 border rounded"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 bg-primary text-primary-foreground rounded"
            >
              حفظ
            </button>
          </div>
        </form>
      )}

      <table className="w-full text-sm border rounded-lg">
        <thead className="bg-muted/50">
          <tr>
            <th className="p-2 text-start">العنوان</th>
            <th className="p-2 text-start">الفئة</th>
            <th className="p-2 text-start">المفتاح</th>
            <th className="p-2" />
          </tr>
        </thead>
        <tbody>
          {articles.map((a) => (
            <tr key={a.id} className="border-t">
              <td className="p-2">{a.titleAr}</td>
              <td className="p-2 text-muted-foreground">{a.category}</td>
              <td className="p-2 font-mono text-xs">{a.screenKey ?? '—'}</td>
              <td className="p-2 text-end whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => edit(a)}
                  className="px-2 py-1 border rounded text-xs hover:bg-muted me-1"
                >
                  تعديل
                </button>
                <button
                  type="button"
                  onClick={() => remove(a)}
                  className="px-2 py-1 text-xs text-destructive hover:bg-destructive/10 rounded"
                >
                  حذف
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
