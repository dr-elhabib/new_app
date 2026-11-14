'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  type AutoFillReport,
  PERIOD_TIMES,
  type Period,
  schoolWeekOf,
  todayInAlgiers,
  type WeekSlotView,
  type WeekView,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { getSelectedYearId, useSession } from '@/lib/session';
import { PromptDialog } from '@/components/ui/prompt-dialog';

const DAYS_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'];
const PERIODS: Period[] = [1, 2, 3, 4, 5, 6, 7, 8];

export default function WeekProgramPage() {
  const { session } = useSession();
  const yearId = getSelectedYearId() ?? session?.currentYearId ?? null;
  const [week, setWeek] = useState<number | null>(null);
  const [data, setData] = useState<WeekView | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [dragFrom, setDragFrom] = useState<WeekSlotView | null>(null);
  const [customSlot, setCustomSlot] = useState<{ day: number; period: number } | null>(null);

  // Start on the school week that contains today.
  useEffect(() => {
    if (!yearId || week !== null) return;
    apiFetch<Array<{ id: number; startsOn: string }>>('/school-years')
      .then((ys) => {
        const y = ys.find((x) => x.id === yearId);
        setWeek(y ? Math.max(1, schoolWeekOf(todayInAlgiers(), y.startsOn)) : 1);
      })
      .catch(() => setWeek(1));
  }, [yearId, week]);

  const load = useCallback(() => {
    if (week === null) return;
    apiFetch<WeekView>(`/program/week/${week}`)
      .then(setData)
      .catch((e: unknown) =>
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل التحميل.' }),
      );
  }, [week]);

  useEffect(load, [load]);

  const act = async (path: string, init: RequestInit) => {
    try {
      await apiFetch(`/program/week/${week}${path}`, init);
      load();
      return true;
    } catch (e: unknown) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : 'تعذّرت العملية.' });
      return false;
    }
  };

  const fill = async () => {
    try {
      const r = await apiFetch<AutoFillReport>(`/program/week/${week}/auto-fill`, {
        method: 'POST',
      });
      setMsg({
        type: r.unplaced.length ? 'err' : 'ok',
        text:
          `وُضعت ${r.placed} حصة.` +
          (r.unplaced.length
            ? ` لم يجد مكانًا: ${r.unplaced.map((u) => u.titleAr).join('، ')}`
            : ''),
      });
      load();
    } catch (e: unknown) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل الملء التلقائي.' });
    }
  };

  const addCustom = (day: number, period: number) => {
    setCustomSlot({ day, period });
  };

  const handleCustomSubmit = (values: Record<string, string>) => {
    if (!customSlot) return;
    const titleAr = values.titleAr?.trim();
    if (!titleAr) return;
    const note = values.note?.trim() || null;
    void act(`/slots/${customSlot.day}/${customSlot.period}`, {
      method: 'PUT',
      body: JSON.stringify({ titleAr, note }),
    });
    setCustomSlot(null);
  };

  const drop = (day: number, period: number) => {
    const from = dragFrom;
    setDragFrom(null);
    if (!from || (from.day === day && from.period === period)) return;
    void act(`/slots/${day}/${period}`, {
      method: 'PUT',
      body: JSON.stringify({ moveFrom: { day: from.day, period: from.period } }),
    });
  };

  const cell = (day: number, period: number) =>
    data?.slots.find((s) => s.day === day && s.period === period);

  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">البرنامج الأسبوعي</h1>
          <p className="text-sm mt-1">
            <Link href="/program/year" className="underline">
              البرنامج السنوي
            </Link>{' '}
            ·{' '}
            <Link href="/cards" className="underline">
              البطاقات التقنية
            </Link>
          </p>
          {data && (
            <p className="text-sm text-muted-foreground mt-1">
              الأسبوع {data.week}: {data.dates[0]} → {data.dates[4]}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label="الأسبوع السابق"
            disabled={!week || week <= 1}
            onClick={() => setWeek((w) => (w ?? 1) - 1)}
            className="px-3 py-2 border rounded-md text-sm disabled:opacity-40"
          >
            →
          </button>
          <input
            type="number"
            min={1}
            max={53}
            aria-label="رقم الأسبوع الدراسي"
            value={week ?? ''}
            onChange={(e) => setWeek(Math.max(1, Number(e.target.value) || 1))}
            className="w-16 border rounded-md p-2 text-sm bg-background text-center"
          />
          <button
            type="button"
            aria-label="الأسبوع التالي"
            onClick={() => setWeek((w) => (w ?? 0) + 1)}
            className="px-3 py-2 border rounded-md text-sm"
          >
            ←
          </button>
          <button
            type="button"
            onClick={fill}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
          >
            ملء تلقائي
          </button>
          {week && (
            <>
              <Link
                href={`/program/week/print?week=${week}`}
                className="px-3 py-2 border rounded-md text-sm hover:bg-muted"
              >
                طباعة
              </Link>
              <a
                href={`/api/program/week/${week}/ics`}
                className="px-3 py-2 border rounded-md text-sm hover:bg-muted"
              >
                تصدير إلى التقويم
              </a>
            </>
          )}
        </div>
      </div>

      {msg && (
        <div
          className={`p-3 rounded-md text-sm border ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-900 border-amber-200'}`}
        >
          {msg.text}
        </div>
      )}

      {data && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm min-w-[720px]">
            <thead>
              <tr>
                <th className="p-2 border bg-muted/50 w-24">الحصة</th>
                {DAYS_AR.map((d, i) => (
                  <th
                    key={d}
                    className={`p-2 border ${data.holidayDays[i] ? 'bg-zinc-200 text-zinc-500' : 'bg-muted/50'}`}
                  >
                    {d}
                    <div className="text-xs font-normal">{data.dates[i]}</div>
                    {data.holidayDays[i] && <div className="text-xs font-normal">عطلة</div>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERIODS.map((p) => (
                <tr key={p}>
                  <th className="p-2 border text-xs font-normal text-muted-foreground">
                    {PERIOD_TIMES[p].start}–{PERIOD_TIMES[p].end}
                  </th>
                  {DAYS_AR.map((_, day) => {
                    const slot = cell(day, p);
                    const holiday = data.holidayDays[day];
                    return (
                      <td
                        key={day}
                        onDragOver={(e) => !holiday && e.preventDefault()}
                        onDrop={() => drop(day, p)}
                        className={`border p-1 h-14 align-top ${holiday ? 'bg-zinc-100' : ''}`}
                      >
                        {slot ? (
                          <div
                            draggable
                            onDragStart={() => setDragFrom(slot)}
                            className={`h-full rounded p-1 text-xs cursor-grab ${slot.isCustom ? 'bg-violet-100 text-violet-900' : 'bg-sky-100 text-sky-900'}`}
                          >
                            <div className="flex justify-between gap-1">
                              <span className="font-medium">{slot.titleAr}</span>
                              <button
                                type="button"
                                aria-label="حذف من الأسبوع"
                                onClick={() => act(`/slots/${day}/${p}`, { method: 'DELETE' })}
                                className="text-muted-foreground hover:text-destructive"
                              >
                                ×
                              </button>
                            </div>
                            {slot.note && <div className="opacity-75">{slot.note}</div>}
                          </div>
                        ) : (
                          !holiday && (
                            <button
                              type="button"
                              aria-label={`إضافة نشاط ${DAYS_AR[day]} الحصة ${p}`}
                              onClick={() => addCustom(day, p)}
                              className="w-full h-full text-muted-foreground/40 hover:text-muted-foreground hover:bg-muted/40 rounded"
                            >
                              +
                            </button>
                          )
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PromptDialog
        open={customSlot !== null}
        onOpenChange={(open) => {
          if (!open) setCustomSlot(null);
        }}
        title="نشاط جديد"
        fields={[
          { name: 'titleAr', label: 'عنوان النشاط', required: true },
          { name: 'note', label: 'ملاحظة (اختياري)', multiline: true },
        ]}
        onSubmit={handleCustomSubmit}
      />
    </div>
  );
}
