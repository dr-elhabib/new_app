'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  PERIOD_TIMES,
  type Period,
  schoolWeekOf,
  todayInAlgiers,
  type WeekSlotView,
  type WeekView,
} from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { OdooCalendarView, type OdooCalendarEvent } from '@/components/odoo/views';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { getSelectedYearId, useSession } from '@/lib/session';
import { programService } from '@/services/program.service';
import { schoolYearsService } from '@/services/school-years.service';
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
  const [fillConfirmOpen, setFillConfirmOpen] = useState(false);
  const [currentView, setCurrentView] = useState<OdooViewType>('list');

  // Start on the school week that contains today.
  useEffect(() => {
    if (!yearId || week !== null) return;
    schoolYearsService
      .listPublished()
      .then((ys) => {
        const y = ys.find((x) => x.id === yearId);
        setWeek(y ? Math.max(1, schoolWeekOf(todayInAlgiers(), y.startsOn)) : 1);
      })
      .catch(() => setWeek(1));
  }, [yearId, week]);

  const load = useCallback(() => {
    if (week === null) return;
    programService
      .week(week)
      .then(setData)
      .catch((e: unknown) =>
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل التحميل.' }),
      );
  }, [week]);

  useEffect(load, [load]);

  /** Run one slot operation on the current week, then reload; reports failures in the banner. */
  const act = async (op: (week: number) => Promise<unknown>) => {
    if (week === null) return false;
    try {
      await op(week);
      load();
      return true;
    } catch (e: unknown) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : 'تعذّرت العملية.' });
      return false;
    }
  };

  const handleAutoFill = async () => {
    try {
      if (week === null) return;
      const r = await programService.autoFillWeek(week);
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
    const { day, period } = customSlot;
    void act((w) => programService.putWeekSlot(w, day, period, { titleAr, note }));
    setCustomSlot(null);
  };

  const drop = (day: number, period: number) => {
    const from = dragFrom;
    setDragFrom(null);
    if (!from || (from.day === day && from.period === period)) return;
    void act((w) =>
      programService.putWeekSlot(w, day, period, {
        moveFrom: { day: from.day, period: from.period },
      }),
    );
  };

  const cell = (day: number, period: number) =>
    data?.slots.find((s) => s.day === day && s.period === period);

  const calendarEvents: OdooCalendarEvent[] = (data?.slots ?? []).map((slot, idx) => {
    const dateStr = data?.dates[slot.day] ?? '2024-01-01';
    const periodTime = PERIOD_TIMES[slot.period as Period];
    const startStr = periodTime ? `${dateStr}T${periodTime.start}:00` : `${dateStr}T08:00:00`;
    const endStr = periodTime ? `${dateStr}T${periodTime.end}:00` : `${dateStr}T09:00:00`;
    return {
      id: `slot-${slot.day}-${slot.period}-${idx}`,
      title: slot.titleAr,
      start: startStr,
      end: endStr,
      color: slot.isCustom ? 4 : 2,
    };
  });

  return (
    <div className="space-y-4">
      {/* 1. ControlPanel Header */}
      <ControlPanel
        breadcrumbs={[{ label: 'البرنامج الأسبوعي' }]}
        primaryAction={{
          label: 'ملء تلقائي',
          onClick: () => setFillConfirmOpen(true),
        }}
        currentView={currentView}
        onViewChange={setCurrentView}
        availableViews={['list', 'calendar']}
        secondaryActions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-label="الأسبوع السابق"
              disabled={!week || week <= 1}
              onClick={() => setWeek((w) => (w ?? 1) - 1)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-input bg-background text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors disabled:opacity-40"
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
              className="h-9 w-16 rounded-md border border-input bg-background p-1 text-center text-sm font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
            />
            <button
              type="button"
              aria-label="الأسبوع التالي"
              onClick={() => setWeek((w) => (w ?? 0) + 1)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-input bg-background text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
            >
              ←
            </button>
            {week && (
              <>
                <Link
                  href={`/program/week/print?week=${week}`}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
                >
                  طباعة
                </Link>
                <a
                  href={`/api/program/week/${week}/ics`}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
                >
                  تصدير إلى التقويم
                </a>
              </>
            )}
          </div>
        }
      />

      {data && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
          <div>
            الأسبوع <strong className="text-foreground tabular-nums">{data.week}</strong>: {data.dates[0]} ← {data.dates[4]}
          </div>
          <div className="flex items-center gap-3">
            <Link href="/program/year" className="hover:text-primary underline">
              البرنامج السنوي
            </Link>
            <span>·</span>
            <Link href="/casework/cards" className="hover:text-primary underline">
              البطاقات التقنية
            </Link>
          </div>
        </div>
      )}

      {msg && (
        <div
          role="alert"
          className={`p-3 rounded-xl text-sm border flex items-center justify-between ${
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

      {/* 2. Main Content: Algerian Period Grid or OdooCalendarView */}
      {currentView === 'calendar' ? (
        <div className="rounded-xl border border-border bg-card p-4 shadow-2xs">
          <OdooCalendarView
            view="week"
            events={calendarEvents}
            currentDate={data?.dates[0]}
            onEventClick={(ev) => {
              setMsg({ type: 'ok', text: `النشاط المحدد: ${ev.title}` });
            }}
          />
        </div>
      ) : (
        data && (
          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-2xs">
            <table className="w-full border-collapse text-sm min-w-[720px]">
              <thead>
                <tr>
                  <th className="p-3 border-b border-border bg-muted/60 text-start w-28 font-semibold text-foreground text-xs">
                    الحصة
                  </th>
                  {DAYS_AR.map((d, i) => (
                    <th
                      key={d}
                      className={`p-3 border-b border-s border-border text-center ${
                        data.holidayDays[i] ? 'bg-muted/30 text-muted-foreground' : 'bg-muted/60 text-foreground'
                      }`}
                    >
                      <div className="font-semibold text-sm">{d}</div>
                      <div className="text-xs font-normal text-muted-foreground tabular-nums mt-0.5">
                        {data.dates[i]}
                      </div>
                      {data.holidayDays[i] && (
                        <div className="text-[11px] font-semibold text-amber-700 mt-0.5">عطلة</div>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {PERIODS.map((p) => (
                  <tr key={p} className="hover:bg-muted/20 transition-colors">
                    <th className="p-3 border-s border-border text-xs font-medium text-muted-foreground text-start tabular-nums bg-muted/20">
                      {PERIOD_TIMES[p].start} – {PERIOD_TIMES[p].end}
                    </th>
                    {DAYS_AR.map((_, day) => {
                      const slot = cell(day, p);
                      const holiday = data.holidayDays[day];
                      return (
                        <td
                          key={day}
                          onDragOver={(e) => !holiday && e.preventDefault()}
                          onDrop={() => drop(day, p)}
                          className={`border-s border-border p-1.5 h-16 align-top transition-colors ${
                            holiday ? 'bg-muted/30' : 'bg-background'
                          }`}
                        >
                          {slot ? (
                            <div
                              draggable
                              onDragStart={() => setDragFrom(slot)}
                              className={`h-full rounded-lg p-2 text-xs cursor-grab shadow-2xs transition-colors ${
                                slot.isCustom
                                  ? 'bg-purple-500/10 border border-purple-500/20 text-purple-900'
                                  : 'bg-primary/10 border border-primary/20 text-primary-foreground'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-1">
                                <span className="font-bold text-foreground leading-tight">
                                  {slot.titleAr}
                                </span>
                                <button
                                  type="button"
                                  aria-label="حذف من الأسبوع"
                                  onClick={() => act((w) => programService.clearWeekSlot(w, day, p))}
                                  className="text-muted-foreground hover:text-destructive text-sm font-bold leading-none px-1"
                                >
                                  ×
                                </button>
                              </div>
                              {slot.note && (
                                <div className="text-[11px] text-muted-foreground mt-1 line-clamp-1">
                                  {slot.note}
                                </div>
                              )}
                            </div>
                          ) : (
                            !holiday && (
                              <button
                                type="button"
                                aria-label={`إضافة نشاط ${DAYS_AR[day]} الحصة ${p}`}
                                onClick={() => addCustom(day, p)}
                                className="w-full h-full text-muted-foreground/30 hover:text-primary hover:bg-muted/40 rounded-lg text-lg font-bold transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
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
        )
      )}

      {/* Auto-fill Confirmation Dialog */}
      <OdooConfirmDialog
        open={fillConfirmOpen}
        onOpenChange={setFillConfirmOpen}
        title="الملء التلقائي للبرنامج الأسبوعي"
        description="سيقوم النظام بجدولة الأنشطة تلقائياً في الساعات الشاغرة للأسبوع الحالي وفق الإسناد التربوي."
        confirmLabel="بدء الملء التلقائي"
        onConfirm={handleAutoFill}
      />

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
