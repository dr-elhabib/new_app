'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  type PublicationTarget,
  type PublishReport,
  type ReferenceCardDto,
  SchoolType,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';

const AUDIENCE_NAMES: Record<string, string> = {
  ALL: 'جميع الأطوار',
  PRIMARY: 'ابتدائي',
  MIDDLE: 'متوسط',
  SECONDARY: 'ثانوي',
};

export default function AdminReferenceCardsPage() {
  const [cards, setCards] = useState<ReferenceCardDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters
  const [audienceFilter, setAudienceFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');

  // Publish Dialog
  const [publishCard, setPublishCard] = useState<ReferenceCardDto | null>(null);
  const [publishNote, setPublishNote] = useState('');
  const [targetKind, setTargetKind] = useState<'ALL' | 'SCHOOL_TYPE' | 'ADVISERS'>('ALL');
  const [targetSchoolType, setTargetSchoolType] = useState<SchoolType>(SchoolType.SECONDARY);
  const [targetUserIds, setTargetUserIds] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishReport, setPublishReport] = useState<PublishReport | null>(null);

  const loadCards = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (audienceFilter) params.set('audience', audienceFilter);
    if (categoryFilter) params.set('category', categoryFilter);

    apiFetch<ReferenceCardDto[]>(`/admin/cards?${params.toString()}`)
      .then((data) => setCards(data))
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل البطاقات المرجعية.',
        });
      })
      .finally(() => setLoading(false));
  }, [audienceFilter, categoryFilter]);

  useEffect(() => {
    loadCards();
  }, [loadCards]);

  const handleArchive = async (id: number) => {
    if (!confirm('هل أنت متأكد من أرشفة هذه البطاقة؟')) return;
    try {
      await apiFetch(`/admin/cards/${id}/archive`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تمت أرشفة البطاقة بنجاح.' });
      loadCards();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل أرشفة البطاقة.',
      });
    }
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publishCard) return;

    let target: PublicationTarget;
    if (targetKind === 'ALL') {
      target = { kind: 'ALL' };
    } else if (targetKind === 'SCHOOL_TYPE') {
      target = { kind: 'SCHOOL_TYPE', schoolType: targetSchoolType };
    } else {
      const ids = targetUserIds
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      target = { kind: 'ADVISERS', userIds: ids };
    }

    setPublishing(true);
    try {
      const rep = await apiFetch<PublishReport>(`/admin/cards/${publishCard.id}/publish`, {
        method: 'POST',
        body: JSON.stringify({ noteAr: publishNote, target }),
      });
      setPublishReport(rep);
      loadCards();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل نشر البطاقة.',
        variant: 'destructive',
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">إدارة البطاقات المرجعية</h1>
          <p className="text-sm text-muted-foreground mt-1">
            إنشاء وتعديل ونشر البطاقات المرجعية والخطوات التابعة للمستشارين
          </p>
        </div>
        <Link
          href="/admin/cards/new"
          className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-md hover:bg-primary/90 transition"
        >
          + بطاقة مرجعية جديدة
        </Link>
      </div>

      {msg && (
        <div
          className={`p-4 rounded-md text-sm border ${
            msg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'bg-destructive/10 text-destructive border-destructive/20'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4 bg-card border rounded-lg p-4">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium">الطور المستهدف:</label>
          <select
            value={audienceFilter}
            onChange={(e) => setAudienceFilter(e.target.value)}
            className="border rounded px-3 py-1.5 text-sm bg-background"
          >
            <option value="">الكل</option>
            <option value="ALL">جميع الأطوار</option>
            <option value="PRIMARY">الابتدائي</option>
            <option value="MIDDLE">المتوسط</option>
            <option value="SECONDARY">الثانوي</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-sm font-medium">الفئة:</label>
          <input
            type="text"
            placeholder="تصفية حسب الفئة..."
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="border rounded px-3 py-1.5 text-sm bg-background w-48"
          />
        </div>
      </div>

      {/* Cards Table */}
      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">
          جاري تحميل البطاقات المرجعية...
        </div>
      ) : cards.length === 0 ? (
        <div className="p-12 text-center text-muted-foreground text-sm border border-dashed rounded-lg bg-card">
          لا توجد بطاقات مرجعية مسجلة.
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden bg-card">
          <table className="w-full text-right text-sm">
            <thead className="bg-muted text-muted-foreground font-medium border-b">
              <tr>
                <th className="p-3">الرمز</th>
                <th className="p-3">العنوان</th>
                <th className="p-3">الفئة</th>
                <th className="p-3">الطور</th>
                <th className="p-3">الخطوات</th>
                <th className="p-3">الإصدار الحالي</th>
                <th className="p-3">حالة النشر</th>
                <th className="p-3 text-left">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {cards.map((c) => {
                const hasUnpublished =
                  c.publishedVersion !== null && c.version > c.publishedVersion;
                return (
                  <tr key={c.id} className="hover:bg-muted/50 transition">
                    <td className="p-3 font-mono font-semibold">{c.code}</td>
                    <td className="p-3 font-medium">{c.titleAr}</td>
                    <td className="p-3 text-muted-foreground">{c.category}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded text-xs bg-muted border">
                        {AUDIENCE_NAMES[c.audience] ?? c.audience}
                      </span>
                    </td>
                    <td className="p-3 text-muted-foreground">{c.steps.length} خطوات</td>
                    <td className="p-3 font-mono">v{c.version}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {c.publishedVersion === null ? (
                          <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground border">
                            مسودة (لم تُنشر)
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300">
                            منشور (v{c.publishedVersion})
                          </span>
                        )}
                        {hasUnpublished && (
                          <span className="text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 font-medium">
                            تعديلات غير منشورة
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 text-left">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/cards/${c.id}`}
                          className="px-2.5 py-1 border rounded text-xs hover:bg-muted transition"
                        >
                          تعديل
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setPublishCard(c);
                            setPublishNote('');
                            setPublishReport(null);
                          }}
                          className="px-2.5 py-1 bg-primary text-primary-foreground rounded text-xs hover:bg-primary/90 transition"
                        >
                          نشر
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchive(c.id)}
                          className="px-2.5 py-1 text-destructive hover:bg-destructive/10 rounded text-xs transition"
                        >
                          أرشفة
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Publish Modal */}
      {publishCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card border rounded-lg shadow-xl max-w-lg w-full p-6 space-y-4">
            <h3 className="text-lg font-bold">
              نشر البطاقة: {publishCard.titleAr} (v{publishCard.version})
            </h3>

            {publishReport ? (
              <div className="space-y-4">
                <div className="p-4 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 text-sm">
                  ✓ تم نشر البطاقة بنجاح!
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li>نُسخت إلى: {publishReport.copied} مستشار</li>
                    <li>أُرسل إشعار إلى: {publishReport.notified} مستشار</li>
                    <li>تم تخطي: {publishReport.skipped} مستشار</li>
                  </ul>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setPublishCard(null)}
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 transition"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePublishSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-sm font-medium">
                    ملاحظة الإصدار (تظهر في سجل التغييرات):
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: إضافة خطوة تحميل استمارة الرغبات"
                    value={publishNote}
                    onChange={(e) => setPublishNote(e.target.value)}
                    className="w-full border rounded-md p-2 text-sm bg-background"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">الفئة المستهدفة بالنشر:</label>
                  <div className="space-y-2 text-sm">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="targetKind"
                        checked={targetKind === 'ALL'}
                        onChange={() => setTargetKind('ALL')}
                      />
                      <span>جميع المستشارين المشتركين</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="targetKind"
                        checked={targetKind === 'SCHOOL_TYPE'}
                        onChange={() => setTargetKind('SCHOOL_TYPE')}
                      />
                      <span>حسب الطور التعليمي للمؤسسة</span>
                    </label>

                    {targetKind === 'SCHOOL_TYPE' && (
                      <div className="pr-6">
                        <select
                          value={targetSchoolType}
                          onChange={(e) => setTargetSchoolType(e.target.value as SchoolType)}
                          className="border rounded px-3 py-1.5 text-sm bg-background"
                        >
                          <option value={SchoolType.PRIMARY}>الابتدائي</option>
                          <option value={SchoolType.MIDDLE}>المتوسط</option>
                          <option value={SchoolType.SECONDARY}>الثانوي</option>
                        </select>
                      </div>
                    )}

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="targetKind"
                        checked={targetKind === 'ADVISERS'}
                        onChange={() => setTargetKind('ADVISERS')}
                      />
                      <span>مستشارون محددون (معرّفات)</span>
                    </label>

                    {targetKind === 'ADVISERS' && (
                      <div className="pr-6">
                        <input
                          type="text"
                          placeholder="أدخل معرّفات المستخدمين مفصولة بفاصلة: 1, 2, 5"
                          value={targetUserIds}
                          onChange={(e) => setTargetUserIds(e.target.value)}
                          className="w-full border rounded px-3 py-1.5 text-sm bg-background"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t">
                  <button
                    type="button"
                    onClick={() => setPublishCard(null)}
                    className="px-4 py-2 border rounded-md text-sm hover:bg-muted transition"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={publishing}
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition"
                  >
                    {publishing ? 'جاري النشر...' : 'تأكيد النشر'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
