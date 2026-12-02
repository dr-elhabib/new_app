'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { studioUrl } from '@/lib/studio-url';
import {
  JOURNAL_ACTIVITY_AR,
  JOURNAL_ACTIVITY_TYPES,
  type JournalActivityType,
  type JournalEntryView,
  todayInAlgiers,
} from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooEmptyState } from '@/components/odoo/inputs';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { journalService } from '@/services/journal.service';

type JournalListItem = Omit<JournalEntryView, 'id'> & { id: string };

const DOW_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function monthBounds(month: string) {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
  return {
    from: `${month}-01`,
    to: `${month}-${String(last).padStart(2, '0')}`,
    last,
    firstDow: new Date(Date.UTC(y!, m! - 1, 1)).getUTCDay(),
  };
}

export default function JournalPage() {
  const [month, setMonth] = useState(todayInAlgiers().slice(0, 7));
  const [type, setType] = useState<JournalActivityType | ''>('');
  const [search, setSearch] = useState('');
  const [groupByType, setGroupByType] = useState(false);
  const [sortBy, setSortBy] = useState<string>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [view, setView] = useState<OdooViewType>('list');
  const [entries, setEntries] = useState<JournalEntryView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);
  const [form, setForm] = useState({
    date: todayInAlgiers(),
    activityType: 'MEETING' as JournalActivityType,
    titleAr: '',
    audience: '',
    beneficiaries: 0,
    durationMinutes: 60,
    notes: '',
  });

  const { from, to, last, firstDow } = monthBounds(month);

  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      journalService
        .list({
          from,
          to,
          limit: 50,
          type,
          q: search,
          sortBy: groupByType ? 'activityType' : sortBy,
          sortOrder,
        })
        .then((res) => setEntries(res.items))
        .catch((e: unknown) => setError(e instanceof Error ? e.message : 'فشل التحميل.'));
    }, search.trim() ? 300 : 0);
    return () => clearTimeout(timer);
  }, [from, to, type, search, sortBy, sortOrder, groupByType, refreshKey]);

  const sortedEntries = entries;

  const byDay = useMemo(() => {
    const m = new Map<string, JournalEntryView[]>();
    for (const e of sortedEntries) m.set(e.date, [...(m.get(e.date) ?? []), e]);
    return m;
  }, [sortedEntries]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await journalService.create({
        ...form,
        audience: form.audience || null,
        notes: form.notes || null,
      });
      setAdding(false);
      setForm((f) => ({ ...f, titleAr: '', notes: '' }));
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر الحفظ.');
    }
  };

  const remove = async () => {
    if (deleteTarget === null) return;
    try {
      await journalService.remove(deleteTarget);
      setDeleteTarget(null);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر الحذف.');
    }
  };

  const columns: OdooListColumn<JournalListItem>[] = [
    {
      key: 'date',
      label: 'التاريخ',
      sortable: true,
      render: (_val, item) => (
        <span className="text-xs text-muted-foreground tabular-nums">{item.date}</span>
      ),
    },
    {
      key: 'activityType',
      label: 'النوع',
      sortable: true,
      render: (_val, item) => (
        <span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground text-xs font-medium">
          {JOURNAL_ACTIVITY_AR[item.activityType]}
        </span>
      ),
    },
    {
      key: 'titleAr',
      label: 'العنوان',
      sortable: true,
      render: (_val, item) => (
        <div>
          <span className="font-medium text-foreground">{item.titleAr}</span>
          {item.notes && (
            <div className="text-xs text-muted-foreground mt-0.5">{item.notes}</div>
          )}
        </div>
      ),
    },
    {
      key: 'audience',
      label: 'الفئة المستهدفة',
      render: (_val, item) => (
        <span className="text-xs text-muted-foreground">{item.audience || '—'}</span>
      ),
    },
    {
      key: 'beneficiaries',
      label: 'المستفيدين',
      sortable: true,
      render: (_val, item) => (
        <span className="text-xs font-semibold tabular-nums text-foreground">
          {item.beneficiaries}
        </span>
      ),
    },
    {
      key: 'durationMinutes',
      label: 'المدة (د)',
      sortable: true,
      render: (_val, item) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {item.durationMinutes}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, item) =>
        item.sourceKind ? (
          <span className="text-xs text-muted-foreground">تلقائي</span>
        ) : (
          <button
            type="button"
            onClick={() => setDeleteTarget(Number(item.id))}
            className="text-xs font-medium text-destructive hover:underline"
          >
            حذف
          </button>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <ControlPanel
        breadcrumbs={[
          { label: 'التخطيط والمتابعة', href: '/planning/journal' },
          { label: 'سجل النشاطات' },
        ]}
        title="سجل النشاطات"
        subtitle="توثيق وجدولة النشاطات والمهام اليومية والأسبوعية"
        searchPlaceholder="بحث في عنوان النشاط أو الملاحظات…"
        searchQuery={search}
        onSearchChange={setSearch}
        filterOptions={JOURNAL_ACTIVITY_TYPES.map((t) => ({
          id: t,
          label: JOURNAL_ACTIVITY_AR[t],
          active: type === t,
        }))}
        onFilterToggle={(id) => {
          setType((prev) => (prev === id ? '' : (id as JournalActivityType)));
        }}
        groupByOptions={[
          { id: 'type', label: 'نوع النشاط', active: groupByType },
        ]}
        onGroupByToggle={(id) => {
          if (id === 'type') setGroupByType((prev) => !prev);
        }}
        activeFilters={
          type
            ? [
                {
                  id: type,
                  label: JOURNAL_ACTIVITY_AR[type] || type,
                },
              ]
            : []
        }
        onFilterRemove={() => setType('')}
        currentView={view}
        onViewChange={setView}
        availableViews={['list', 'calendar']}
        primaryAction={{
          label: '+ نشاط',
          onClick: () => setAdding(true),
        }}
        secondaryActions={
          <div className="flex items-center gap-2">
            <input
              type="month"
              aria-label="الشهر"
              value={month}
              onChange={(e) => e.target.value && setMonth(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        }
      />

      {/* Reports Sub-bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 shadow-2xs text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-muted-foreground">التقارير:</span>
          <Link
            href={studioUrl('journal-daily', `/journal/reports/daily?period=${todayInAlgiers()}`, 'التقرير اليومي للنشاطات', '/planning/journal')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted/80 transition-colors"
          >
            اليومي
          </Link>
          <Link
            href={`/planning/journal/typst/monthly?period=${month}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted/80 transition-colors"
          >
            الشهري
          </Link>
          <Link
            href="/planning/journal/typst/term?period=T1"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted/80 transition-colors"
          >
            الفصل 1
          </Link>
          <Link
            href="/planning/journal/typst/term?period=T2"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted/80 transition-colors"
          >
            الفصل 2
          </Link>
          <Link
            href="/planning/journal/typst/term?period=T3"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted/80 transition-colors"
          >
            الفصل 3
          </Link>
          <Link
            href="/planning/journal/typst/annual"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted/80 transition-colors"
          >
            الحصيلة السنوية
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl text-sm border bg-destructive/10 border-destructive/20 text-destructive flex items-center justify-between"
        >
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* New Activity Modal */}
      {adding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-foreground">تسجيل نشاط جديد في السجل</h2>
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <form onSubmit={add} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="text-foreground font-semibold">
                    التاريخ
                    <input
                      type="date"
                      required
                      value={form.date}
                      onChange={(e) => setForm({ ...form, date: e.target.value })}
                      className="block w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </label>
                  <label className="text-foreground font-semibold">
                    النوع
                    <select
                      value={form.activityType}
                      onChange={(e) =>
                        setForm({ ...form, activityType: e.target.value as JournalActivityType })
                      }
                      className="block w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      {JOURNAL_ACTIVITY_TYPES.filter(
                        (t) => t !== 'TASK' && t !== 'INTERVIEW' && t !== 'GROUP_SESSION' && t !== 'FOLLOW_UP',
                      ).map((t) => (
                        <option key={t} value={t}>
                          {JOURNAL_ACTIVITY_AR[t]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    الفئة المستهدفة
                  </label>
                  <input
                    value={form.audience}
                    onChange={(e) => setForm({ ...form, audience: e.target.value })}
                    placeholder="مثال: تلاميذ السنة الرابعة متوسط"
                    className="block w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    العنوان
                  </label>
                  <input
                    required
                    value={form.titleAr}
                    onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
                    placeholder="موضوع النشاط..."
                    className="block w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="text-foreground font-semibold">
                    عدد المستفيدين
                    <input
                      type="number"
                      min={0}
                      value={form.beneficiaries}
                      onChange={(e) => setForm({ ...form, beneficiaries: Number(e.target.value) })}
                      className="block w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </label>
                  <label className="text-foreground font-semibold">
                    المدة (دقيقة)
                    <input
                      type="number"
                      min={0}
                      value={form.durationMinutes}
                      onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                      className="block w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </label>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    ملاحظات
                  </label>
                  <textarea
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="ملاحظات وتفاصيل إضافية عن النشاط..."
                    className="block w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>
              </div>

              <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="rounded-md border border-input bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
                >
                  حفظ النشاط
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {view === 'list' ? (
        entries.length === 0 ? (
          <OdooEmptyState
            title="لا توجد نشاطات في هذا الشهر"
            description="أضف نشاطًا جديدًا أو غيّر الشهر لعرض نشاطات أخرى."
            actionLabel="+ نشاط"
            onAction={() => setAdding(true)}
          />
        ) : sortedEntries.length === 0 ? (
          <OdooEmptyState
            title="لا توجد نتائج مطابقة لبحثك"
            description="حاول تعديل شروط البحث أو الفلاتر المحددة."
          />
        ) : (
          <OdooListView<JournalListItem>
            columns={columns}
            data={sortedEntries.map((e) => ({ ...e, id: String(e.id) }))}
            onSort={(key, direction) => {
              setSortBy(key);
              setSortOrder(direction);
            }}
            emptyMessage="لا توجد نشاطات في هذا الشهر."
          />
        )
      ) : (
        <div className="grid grid-cols-7 gap-px bg-border border border-border rounded-xl overflow-hidden text-xs">
          {DOW_AR.map((d) => (
            <div key={d} className="bg-muted/60 p-2 text-center font-semibold text-foreground">
              {d}
            </div>
          ))}
          {Array.from({ length: firstDow }, (_, i) => (
            <div key={`pad-${i}`} className="bg-background" />
          ))}
          {Array.from({ length: last }, (_, i) => {
            const day = `${month}-${String(i + 1).padStart(2, '0')}`;
            const list = byDay.get(day) ?? [];
            return (
              <div key={day} className="bg-background min-h-20 p-1">
                <div className="text-muted-foreground">{i + 1}</div>
                {list.slice(0, 3).map((e) => (
                  <div
                    key={e.id}
                    className="truncate rounded bg-primary/10 text-primary px-1 mt-0.5 text-[11px]"
                    title={e.titleAr}
                  >
                    {e.titleAr}
                  </div>
                ))}
                {list.length > 3 && <div className="text-muted-foreground">+{list.length - 3}</div>}
              </div>
            );
          })}
        </div>
      )}

      <OdooConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        variant="danger"
        title="تأكيد حذف القيد"
        description="هل أنت متأكد من رغبتك في حذف هذا القيد من سجل النشاطات؟"
        confirmLabel="تأكيد الحذف"
        onConfirm={remove}
      />
    </div>
  );
}
