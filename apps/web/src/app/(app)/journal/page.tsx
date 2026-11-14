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
import { apiFetch } from '@/lib/api';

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
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [entries, setEntries] = useState<JournalEntryView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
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

  const remove = async (id: number) => {
    if (!confirm('حذف هذا القيد؟')) return;
    try {
      await apiFetch(`/journal/${id}`, { method: 'DELETE' });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر الحذف.');
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <h1 className="text-2xl font-bold">سجل النشاطات</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input
            type="month"
            aria-label="الشهر"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="border rounded-md p-2 bg-background"
          />
          <select
            aria-label="نوع النشاط"
            value={type}
            onChange={(e) => setType(e.target.value as JournalActivityType | '')}
            className="border rounded-md p-2 bg-background"
          >
            <option value="">كل الأنواع</option>
            {JOURNAL_ACTIVITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {JOURNAL_ACTIVITY_AR[t]}
              </option>
            ))}
          </select>
          <div className="flex border rounded-md overflow-hidden" role="tablist">
            {(['list', 'calendar'] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
                className={`px-3 py-2 ${view === v ? 'bg-muted font-semibold' : ''}`}
              >
                {v === 'list' ? 'قائمة' : 'تقويم'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md"
          >
            + نشاط
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <span className="text-muted-foreground">التقارير:</span>
        <Link href={`/journal/print/daily?period=${todayInAlgiers()}`} className="underline">
          اليومي
        </Link>
        <Link href={`/journal/print/monthly?period=${month}`} className="underline">
          الشهري
        </Link>
        <Link href="/journal/print/term?period=T1" className="underline">
          الفصل 1
        </Link>
        <Link href="/journal/print/term?period=T2" className="underline">
          الفصل 2
        </Link>
        <Link href="/journal/print/term?period=T3" className="underline">
          الفصل 3
        </Link>
        <Link href="/journal/print/annual" className="underline">
          الحصيلة السنوية
        </Link>
      </div>

      {error && (
        <div className="p-3 rounded-md text-sm border bg-destructive/10 text-destructive">
          {error}
        </div>
      )}

      {adding && (
        <form
          onSubmit={add}
          className="p-5 border rounded-lg bg-card grid grid-cols-1 md:grid-cols-3 gap-3 text-sm"
        >
          <label>
            التاريخ
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="block w-full mt-1 border rounded p-2 bg-background"
            />
          </label>
          <label>
            النوع
            <select
              value={form.activityType}
              onChange={(e) =>
                setForm({ ...form, activityType: e.target.value as JournalActivityType })
              }
              className="block w-full mt-1 border rounded p-2 bg-background"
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
          <label>
            الفئة المستهدفة
            <input
              value={form.audience}
              onChange={(e) => setForm({ ...form, audience: e.target.value })}
              className="block w-full mt-1 border rounded p-2 bg-background"
            />
          </label>
          <label className="md:col-span-3">
            العنوان
            <input
              required
              value={form.titleAr}
              onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
              className="block w-full mt-1 border rounded p-2 bg-background"
            />
          </label>
          <label>
            عدد المستفيدين
            <input
              type="number"
              min={0}
              value={form.beneficiaries}
              onChange={(e) => setForm({ ...form, beneficiaries: Number(e.target.value) })}
              className="block w-full mt-1 border rounded p-2 bg-background"
            />
          </label>
          <label>
            المدة (دقيقة)
            <input
              type="number"
              min={0}
              value={form.durationMinutes}
              onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
              className="block w-full mt-1 border rounded p-2 bg-background"
            />
          </label>
          <label className="md:col-span-3">
            ملاحظات
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="block w-full mt-1 border rounded p-2 bg-background"
            />
          </label>
          <div className="md:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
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

      {view === 'list' ? (
        entries.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground border border-dashed rounded-md">
            لا توجد نشاطات في هذا الشهر.
          </p>
        ) : (
          <div className="space-y-4">
            {[...byDay].map(([day, list]) => (
              <section key={day}>
                <h2 className="text-sm font-semibold text-muted-foreground mb-1">{day}</h2>
                <ul className="divide-y border rounded-lg bg-card">
                  {list.map((e) => (
                    <li
                      key={e.id}
                      className="p-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <div>
                        <span className="px-2 py-0.5 rounded bg-muted text-xs me-2">
                          {JOURNAL_ACTIVITY_AR[e.activityType]}
                        </span>
                        {e.titleAr}
                        {e.notes && (
                          <div className="text-xs text-muted-foreground mt-1">{e.notes}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>{e.beneficiaries} مستفيد</span>
                        <span>{e.durationMinutes} د</span>
                        {e.sourceKind ? (
                          <span title="قيد تلقائي">تلقائي</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => remove(e.id)}
                            className="hover:text-destructive"
                          >
                            حذف
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )
      ) : (
        <div className="grid grid-cols-7 gap-px bg-border border rounded-lg overflow-hidden text-xs">
          {DOW_AR.map((d) => (
            <div key={d} className="bg-muted/60 p-2 text-center font-semibold">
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
                    className="truncate rounded bg-sky-50 px-1 mt-0.5"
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
    </div>
  );
}
