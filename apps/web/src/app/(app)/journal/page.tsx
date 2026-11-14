'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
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
import { apiFetch } from '@/lib/api';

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

  const load = useCallback(() => {
    apiFetch<JournalEntryView[]>(`/journal?from=${from}&to=${to}${type ? `&type=${type}` : ''}`)
      .then(setEntries)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'فشل التحميل.'));
  }, [from, to, type]);

  useEffect(load, [load]);

  const byDay = useMemo(() => {
    const m = new Map<string, JournalEntryView[]>();
    for (const e of entries) m.set(e.date, [...(m.get(e.date) ?? []), e]);
    return m;
  }, [entries]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/journal', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          audience: form.audience || null,
          notes: form.notes || null,
        }),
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
      await apiFetch(`/journal/${deleteTarget}`, { method: 'DELETE' });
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
        breadcrumbs={[{ label: 'سجل النشاطات' }]}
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
              className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
            />
            <select
              aria-label="نوع النشاط"
              value={type}
              onChange={(e) => setType(e.target.value as JournalActivityType | '')}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="">كل الأنواع</option>
              {JOURNAL_ACTIVITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {JOURNAL_ACTIVITY_AR[t]}
                </option>
              ))}
            </select>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2 text-sm px-1">
        <span className="text-muted-foreground">التقارير:</span>
        <Link href={`/journal/print/daily?period=${todayInAlgiers()}`} className="text-primary hover:underline">
          اليومي
        </Link>
        <Link href={`/journal/print/monthly?period=${month}`} className="text-primary hover:underline">
          الشهري
        </Link>
        <Link href="/journal/print/term?period=T1" className="text-primary hover:underline">
          الفصل 1
        </Link>
        <Link href="/journal/print/term?period=T2" className="text-primary hover:underline">
          الفصل 2
        </Link>
        <Link href="/journal/print/term?period=T3" className="text-primary hover:underline">
          الفصل 3
        </Link>
        <Link href="/journal/print/annual" className="text-primary hover:underline">
          الحصيلة السنوية
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl text-sm border bg-destructive/10 border-destructive/20 text-destructive"
        >
          {error}
        </div>
      )}

      {adding && (
        <form
          onSubmit={add}
          className="p-5 border border-border rounded-xl bg-card grid grid-cols-1 md:grid-cols-3 gap-3 text-sm shadow-2xs"
        >
          <label className="text-foreground">
            التاريخ
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="block w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </label>
          <label className="text-foreground">
            النوع
            <select
              value={form.activityType}
              onChange={(e) =>
                setForm({ ...form, activityType: e.target.value as JournalActivityType })
              }
              className="block w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
            >
              {JOURNAL_ACTIVITY_TYPES.filter(
                (t) => t !== 'TASK' && t !== 'INTERVIEW' && t !== 'GROUP_SESSION',
              ).map((t) => (
                <option key={t} value={t}>
                  {JOURNAL_ACTIVITY_AR[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-foreground">
            الفئة المستهدفة
            <input
              value={form.audience}
              onChange={(e) => setForm({ ...form, audience: e.target.value })}
              className="block w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </label>
          <label className="md:col-span-3 text-foreground">
            العنوان
            <input
              required
              value={form.titleAr}
              onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
              className="block w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </label>
          <label className="text-foreground">
            عدد المستفيدين
            <input
              type="number"
              min={0}
              value={form.beneficiaries}
              onChange={(e) => setForm({ ...form, beneficiaries: Number(e.target.value) })}
              className="block w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </label>
          <label className="text-foreground">
            المدة (دقيقة)
            <input
              type="number"
              min={0}
              value={form.durationMinutes}
              onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
              className="block w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </label>
          <label className="md:col-span-3 text-foreground">
            ملاحظات
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="block w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </label>
          <div className="md:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-md border border-input px-4 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              حفظ
            </button>
          </div>
        </form>
      )}

      {view === 'list' ? (
        entries.length === 0 ? (
          <OdooEmptyState
            title="لا توجد نشاطات في هذا الشهر"
            description="أضف نشاطًا جديدًا أو غيّر الشهر لعرض نشاطات أخرى."
            actionLabel="+ نشاط"
            onAction={() => setAdding(true)}
          />
        ) : (
          <OdooListView<JournalListItem>
            columns={columns}
            data={entries.map((e) => ({ ...e, id: String(e.id) }))}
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
