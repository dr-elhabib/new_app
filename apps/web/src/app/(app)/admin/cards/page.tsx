'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  type PublicationTarget,
  type PublishReport,
  type ReferenceCardDto,
  SchoolType,
} from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooEmptyState } from '@/components/odoo/inputs';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';

const AUDIENCE_NAMES: Record<string, string> = {
  ALL: 'جميع الأطوار',
  PRIMARY: 'ابتدائي',
  MIDDLE: 'متوسط',
  SECONDARY: 'ثانوي',
};

type CardListItem = Omit<ReferenceCardDto, 'id'> & { id: string };

export default function AdminReferenceCardsPage() {
  const [cards, setCards] = useState<ReferenceCardDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [audienceFilter, setAudienceFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');

  // Archive confirm
  const [archiveCardId, setArchiveCardId] = useState<number | null>(null);
  const [archiving, setArchiving] = useState(false);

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

  const handleArchive = async () => {
    if (!archiveCardId) return;
    setArchiving(true);
    try {
      await apiFetch(`/admin/cards/${archiveCardId}/archive`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تمت أرشفة البطاقة بنجاح.' });
      setArchiveCardId(null);
      loadCards();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل أرشفة البطاقة.',
      });
    } finally {
      setArchiving(false);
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

  const columns: OdooListColumn<CardListItem>[] = [
    {
      key: 'code',
      label: 'الرمز',
      sortable: true,
      render: (_val, c) => <span className="font-mono font-semibold text-foreground">{c.code}</span>,
    },
    {
      key: 'titleAr',
      label: 'العنوان',
      sortable: true,
      render: (_val, c) => <span className="font-medium text-foreground">{c.titleAr}</span>,
    },
    {
      key: 'category',
      label: 'الفئة',
      sortable: true,
      render: (_val, c) => <span className="text-muted-foreground">{c.category}</span>,
    },
    {
      key: 'audience',
      label: 'الطور',
      render: (_val, c) => (
        <span className="px-2 py-0.5 rounded text-xs bg-muted border border-border text-muted-foreground">
          {AUDIENCE_NAMES[c.audience] ?? c.audience}
        </span>
      ),
    },
    {
      key: 'steps',
      label: 'الخطوات',
      render: (_val, c) => <span className="text-muted-foreground">{c.steps.length} خطوات</span>,
    },
    {
      key: 'version',
      label: 'الإصدار',
      sortable: true,
      render: (_val, c) => <span className="font-mono text-muted-foreground">v{c.version}</span>,
    },
    {
      key: 'publishedVersion',
      label: 'حالة النشر',
      render: (_val, c) => {
        const hasUnpublished = c.publishedVersion !== null && c.version > c.publishedVersion;
        return (
          <div className="flex items-center gap-1.5 flex-wrap">
            {c.publishedVersion === null ? (
              <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                مسودة (لم تُنشر)
              </span>
            ) : (
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-800 border border-emerald-500/20">
                منشور (v{c.publishedVersion})
              </span>
            )}
            {hasUnpublished && (
              <span className="text-xs px-2 py-0.5 rounded bg-amber-500/10 text-amber-800 border border-amber-500/20 font-medium">
                تعديلات غير منشورة
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      render: (_val, c) => (
        <div className="flex items-center justify-end gap-2">
          <Link
            href={`/admin/cards/${c.id}`}
            className="px-2.5 py-1 border border-input rounded text-xs hover:bg-muted transition-colors"
          >
            تعديل
          </Link>
          <button
            type="button"
            onClick={() => {
              const original = cards.find((card) => String(card.id) === c.id);
              if (original) {
                setPublishCard(original);
                setPublishNote('');
                setPublishReport(null);
              }
            }}
            className="px-2.5 py-1 bg-primary text-primary-foreground rounded text-xs hover:bg-primary/90 transition-colors"
          >
            نشر
          </button>
          <button
            type="button"
            onClick={() => setArchiveCardId(Number(c.id))}
            className="px-2.5 py-1 text-destructive hover:bg-destructive/10 rounded text-xs transition-colors"
          >
            أرشفة
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ControlPanel
        breadcrumbs={[{ label: 'الإدارة', href: '/admin' }, { label: 'البطاقات المرجعية' }]}
        primaryAction={{ label: '+ بطاقة مرجعية جديدة', href: '/admin/cards/new' }}
      >
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-muted-foreground">الطور المستهدف:</label>
            <select
              value={audienceFilter}
              onChange={(e) => setAudienceFilter(e.target.value)}
              className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="">الكل</option>
              <option value="ALL">جميع الأطوار</option>
              <option value="PRIMARY">الابتدائي</option>
              <option value="MIDDLE">المتوسط</option>
              <option value="SECONDARY">الثانوي</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-muted-foreground">الفئة:</label>
            <input
              type="text"
              placeholder="تصفية حسب الفئة..."
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="flex h-9 w-48 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
        </div>
      </ControlPanel>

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

      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">
          جاري تحميل البطاقات المرجعية…
        </div>
      ) : cards.length === 0 ? (
        <OdooEmptyState
          title="لا توجد بطاقات مرجعية مسجلة."
          description="قم بإنشاء بطاقة مرجعية جديدة لتظهر هنا."
          actionLabel="+ بطاقة مرجعية جديدة"
          onAction={() => window.location.assign('/admin/cards/new')}
        />
      ) : (
        <OdooListView<CardListItem>
          columns={columns}
          data={cards.map((c) => ({ ...c, id: String(c.id) }))}
          emptyMessage="لا توجد بطاقات مرجعية مسجلة."
        />
      )}

      {/* Archive Confirm Dialog */}
      <OdooConfirmDialog
        open={archiveCardId !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveCardId(null);
        }}
        variant="danger"
        title="تأكيد أرشفة البطاقة"
        description="هل أنت متأكد من أرشفة هذه البطاقة؟ لن تظهر بعد الآن في القائمة النشطة."
        confirmLabel={archiving ? 'جاري الأرشفة…' : 'تأكيد الأرشفة'}
        onConfirm={handleArchive}
      />

      {/* Publish Modal */}
      {publishCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card border border-border rounded-xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-foreground">
              نشر البطاقة: {publishCard.titleAr} (v{publishCard.version})
            </h3>

            {publishReport ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-500/10 text-emerald-800 border border-emerald-500/20 text-sm">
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
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 transition-colors"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePublishSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-foreground">
                    ملاحظة الإصدار (تظهر في سجل التغييرات):
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: إضافة خطوة تحميل استمارة الرغبات"
                    value={publishNote}
                    onChange={(e) => setPublishNote(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">الفئة المستهدفة بالنشر:</label>
                  <div className="space-y-2 text-sm">
                    <label className="flex items-center gap-2 cursor-pointer text-foreground">
                      <input
                        type="radio"
                        name="targetKind"
                        checked={targetKind === 'ALL'}
                        onChange={() => setTargetKind('ALL')}
                      />
                      <span>جميع المستشارين المشتركين</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer text-foreground">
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
                          className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        >
                          <option value={SchoolType.PRIMARY}>الابتدائي</option>
                          <option value={SchoolType.MIDDLE}>المتوسط</option>
                          <option value={SchoolType.SECONDARY}>الثانوي</option>
                        </select>
                      </div>
                    )}

                    <label className="flex items-center gap-2 cursor-pointer text-foreground">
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
                          className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setPublishCard(null)}
                    className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-muted transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={publishing}
                    className="inline-flex h-9 items-center justify-center rounded-md bg-primary text-primary-foreground px-4 text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
                  >
                    {publishing ? 'جاري النشر…' : 'تأكيد النشر'}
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
