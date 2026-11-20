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
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<string>('id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [groupByAudience, setGroupByAudience] = useState(false);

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
  const [allCategories, setAllCategories] = useState<string[]>([]);

  const loadCards = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (audienceFilter) params.set('audience', audienceFilter);
    if (categoryFilter) params.set('category', categoryFilter);
    if (search.trim()) params.set('q', search.trim());
    if (sortBy) params.set('sortBy', sortBy);
    if (sortOrder) params.set('sortOrder', sortOrder);

    apiFetch<ReferenceCardDto[]>(`/admin/cards?${params.toString()}`)
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setCards(list);
        setAllCategories((prev) =>
          prev.length === 0 && !audienceFilter && !categoryFilter && !search.trim()
            ? (Array.from(new Set(list.map((c) => c.category).filter(Boolean))) as string[])
            : prev,
        );
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل البطاقات المرجعية.',
        });
      })
      .finally(() => setLoading(false));
  }, [audienceFilter, categoryFilter, search, sortBy, sortOrder]);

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

  const distinctCategories = (
    allCategories.length > 0
      ? allCategories
      : Array.from(new Set(cards.map((c) => c.category).filter(Boolean)))
  ) as string[];

  const filterOptions = [
    { id: 'aud-ALL', label: 'جميع الأطوار', active: audienceFilter === 'ALL' },
    { id: 'aud-PRIMARY', label: 'الابتدائي', active: audienceFilter === 'PRIMARY' },
    { id: 'aud-MIDDLE', label: 'المتوسط', active: audienceFilter === 'MIDDLE' },
    { id: 'aud-SECONDARY', label: 'الثانوي', active: audienceFilter === 'SECONDARY' },
    ...distinctCategories.map((cat) => ({
      id: `cat-${cat}`,
      label: cat,
      active: categoryFilter === cat,
    })),
  ];

  const activeFilters = [
    ...(audienceFilter
      ? [
          {
            id: `aud-${audienceFilter}`,
            label: AUDIENCE_NAMES[audienceFilter] || audienceFilter,
          },
        ]
      : []),
    ...(categoryFilter ? [{ id: `cat-${categoryFilter}`, label: categoryFilter }] : []),
  ];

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
      key: 'timeType',
      label: 'التوقيت',
      render: (_val, c) => {
        const timeLabels: Record<string, { label: string; cls: string }> = {
          PERMANENT: { label: 'دائم', cls: 'bg-blue-500/10 text-blue-800 border-blue-500/20' },
          TEMPORARY: { label: 'مؤقت', cls: 'bg-amber-500/10 text-amber-800 border-amber-500/20' },
          ON_ORDER: { label: 'حسب الطلب', cls: 'bg-purple-500/10 text-purple-800 border-purple-500/20' },
        };
        const conf = timeLabels[c.timeType] ?? {
          label: c.timeType,
          cls: 'bg-muted text-muted-foreground border-border',
        };
        return (
          <span className={`text-xs px-2 py-0.5 rounded border ${conf.cls} font-medium`}>
            {conf.label}
          </span>
        );
      },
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
        title="البطاقات المرجعية"
        subtitle="إدارة ونشر البطاقات المرجعية الرسمية لمستشاري التوجيه."
        breadcrumbs={[{ label: 'الإدارة', href: '/admin' }, { label: 'البطاقات المرجعية' }]}
        primaryAction={{ label: '+ بطاقة مرجعية جديدة', href: '/admin/cards/new' }}
        searchPlaceholder="بحث في البطاقات المرجعية أو الرمز أو الفئة..."
        searchQuery={search}
        onSearchChange={setSearch}
        filterOptions={filterOptions}
        onFilterToggle={(id) => {
          if (id.startsWith('aud-')) {
            const aud = id.replace('aud-', '');
            setAudienceFilter((prev) => (prev === aud ? '' : aud));
          } else if (id.startsWith('cat-')) {
            const cat = id.replace('cat-', '');
            setCategoryFilter((prev) => (prev === cat ? '' : cat));
          }
        }}
        groupByOptions={[
          { id: 'audience', label: 'الطور المستهدف', active: groupByAudience },
        ]}
        onGroupByToggle={(id) => {
          if (id === 'audience') setGroupByAudience((prev) => !prev);
        }}
        activeFilters={activeFilters}
        onFilterRemove={(id) => {
          if (id.startsWith('aud-')) setAudienceFilter('');
          else if (id.startsWith('cat-')) setCategoryFilter('');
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

      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">
          جاري تحميل البطاقات المرجعية…
        </div>
      ) : cards.length === 0 ? (
        <OdooEmptyState
          title="لا توجد بطاقات مرجعية مطابقة."
          description="قم بتعديل شروط البحث أو الفلاتر، أو أنشئ بطاقة مرجعية جديدة."
          actionLabel="+ بطاقة مرجعية جديدة"
          onAction={() => window.location.assign('/admin/cards/new')}
        />
      ) : (
        <OdooListView<CardListItem>
          columns={columns}
          data={cards.map((c) => ({ ...c, id: String(c.id) }))}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={(col, dir) => {
            setSortBy(col);
            setSortOrder(dir);
          }}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            {/* Header */}
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                  🚀
                </div>
                <div>
                  <h3 className="text-lg font-bold text-foreground">
                    نشر البطاقة: {publishCard.titleAr}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    الإصدار الحالي: v{publishCard.version} · رمز البطاقة: {publishCard.code}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPublishCard(null)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            {publishReport ? (
              <div className="p-6 space-y-4">
                <div className="p-4 rounded-xl bg-emerald-500/10 text-emerald-800 border border-emerald-500/20 text-sm">
                  ✓ تم نشر البطاقة بنجاح!
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li>نُسخت إلى: {publishReport.copied} مستشار</li>
                    <li>أُرسل إشعار إلى: {publishReport.notified} مستشار</li>
                    <li>تم تخطي: {publishReport.skipped} مستشار</li>
                  </ul>
                </div>
                <div className="flex justify-end pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setPublishCard(null)}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-primary text-primary-foreground px-5 text-xs font-semibold hover:bg-primary/90 transition-colors shadow-xs"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePublishSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
                <div className="px-6 py-6 space-y-5 overflow-y-auto flex-1 min-h-0">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      ملاحظة الإصدار (تظهر في سجل التغييرات) <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: إضافة خطوة تحميل استمارة الرغبات"
                      value={publishNote}
                      onChange={(e) => setPublishNote(e.target.value)}
                      className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                  </div>

                  <div className="space-y-3 pt-2">
                    <label className="text-xs font-semibold text-foreground">الفئة المستهدفة بالنشر:</label>
                    <div className="space-y-2 text-sm bg-muted/20 p-4 rounded-xl border border-border">
                      <label className="flex items-center gap-2 cursor-pointer text-foreground">
                        <input
                          type="radio"
                          name="targetKind"
                          checked={targetKind === 'ALL'}
                          onChange={() => setTargetKind('ALL')}
                        />
                        <span>جميع المستشارين المشتركين في المنصة</span>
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
                        <div className="pr-6 pt-1">
                          <select
                            value={targetSchoolType}
                            onChange={(e) => setTargetSchoolType(e.target.value as SchoolType)}
                            className="flex h-9 rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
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
                        <div className="pr-6 pt-1">
                          <input
                            type="text"
                            placeholder="أدخل معرّفات المستخدمين مفصولة بفاصلة: 1, 2, 5"
                            value={targetUserIds}
                            onChange={(e) => setTargetUserIds(e.target.value)}
                            className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-border bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                  <span className="text-xs text-muted-foreground text-center sm:text-start">
                    سيتم إرسال إشعارات فورية لجميع المستشارين المستهدفين.
                  </span>
                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <button
                      type="button"
                      onClick={() => setPublishCard(null)}
                      className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={publishing || !publishNote.trim()}
                      className="inline-flex h-9 items-center justify-center rounded-lg bg-primary text-primary-foreground px-5 text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-xs"
                    >
                      {publishing ? 'جاري النشر…' : 'تأكيد النشر'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
