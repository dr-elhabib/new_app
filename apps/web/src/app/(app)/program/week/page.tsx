'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { studioUrl } from '@/lib/studio-url';
import { PERIOD_TIMES, type Period, type ProgramItemView } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { OdooCalendarView, type OdooCalendarEvent } from '@/components/odoo/views';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { programService } from '@/services/program.service';
import { useWeekProgram } from './components/useWeekProgram';
import { WeekPlannedTasksSidebar } from './components/WeekPlannedTasksSidebar';
import { WeekSlotModal } from './components/WeekSlotModal';
import { WeekTimetableGrid } from './components/WeekTimetableGrid';

export default function WeekProgramPage() {
  const {
    week,
    setWeek,
    data,
    loading,
    error,
    msg,
    setMsg,
    clearMsg,
    reload,
    act,
    autoFill,
    copyPrevious,
    markTaskDone,
  } = useWeekProgram();
  const [slotTarget, setSlotTarget] = useState<{ day: number; period: number } | null>(null);
  const [fillConfirmOpen, setFillConfirmOpen] = useState(false);
  const [currentView, setCurrentView] = useState<OdooViewType>('list');
  const [draggedItem, setDraggedItem] = useState<ProgramItemView | null>(null);

  const placedItemIds = useMemo(
    () =>
      new Set(
        (data?.slots ?? [])
          .map((s) => s.programItemId)
          .filter((id): id is number => id !== null),
      ),
    [data],
  );

  const calendarEvents: OdooCalendarEvent[] = useMemo(
    () =>
      (data?.slots ?? []).map((slot, idx) => {
        const dateStr = data?.dates[slot.day] ?? '2024-01-01';
        const periodTime = PERIOD_TIMES[slot.period as Period];
        const startStr = periodTime ? `${dateStr}T${periodTime.start}:00` : `${dateStr}T08:00:00`;
        const endStr = periodTime ? `${dateStr}T${periodTime.end}:00` : `${dateStr}T09:00:00`;
        return {
          id: `slot-${slot.day}-${slot.period}-${idx}`,
          title: slot.titleAr,
          start: startStr,
          end: endStr,
          color: slot.programItemStatus === 'DONE' ? 10 : slot.isCustom ? 4 : 2,
        };
      }),
    [data],
  );

  return (
    <div className="space-y-4">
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
                <button
                  type="button"
                  onClick={() => setSlotTarget({ day: 0, period: 1 })}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
                >
                  + إضافة نشاط يدوي
                </button>
                <button
                  type="button"
                  disabled={week <= 1}
                  onClick={() => void copyPrevious()}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors disabled:opacity-40"
                >
                  نسخ الأسبوع السابق
                </button>
                <Link
                  href={studioUrl('program-week', `/program/week/${week}`, `البرنامج الأسبوعي - الأسبوع ${week}`, '/program/week')}
                  target="_blank"
                  rel="noopener noreferrer"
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
          <button type="button" onClick={clearMsg} aria-label="إغلاق التنبيه" className="font-bold">
            ×
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="p-12 text-center text-sm text-muted-foreground border rounded-xl bg-card">
          جاري تحميل البرنامج الأسبوعي…
        </div>
      ) : error && !data ? (
        <div
          role="alert"
          className="p-8 text-center text-sm text-destructive border border-destructive/20 bg-destructive/10 rounded-xl space-y-3"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void reload()}
            className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : currentView === 'calendar' ? (
        <div className="rounded-xl border border-border bg-card p-4 shadow-2xs space-y-2">
          <p className="text-xs text-muted-foreground">
            انقر على أي يوم دراسي (الأحد–الخميس) لإضافة نشاط يدويًا في الجدول الأسبوعي.
          </p>
          <OdooCalendarView
            view="week"
            events={calendarEvents}
            currentDate={data?.dates[0]}
            onDateClick={(dateStr) => {
              if (!data) return;
              const dayIdx = data.dates.indexOf(dateStr);
              if (dayIdx === -1) {
                setMsg({ type: 'err', text: 'اختر يومًا دراسيًا من الأسبوع الحالي (الأحد–الخميس).' });
                return;
              }
              if (data.holidayDays[dayIdx]) {
                setMsg({ type: 'err', text: 'هذا اليوم عطلة رسمية.' });
                return;
              }
              const usedPeriods = new Set(
                data.slots.filter((s) => s.day === dayIdx).map((s) => s.period),
              );
              const freePeriod = [1, 2, 3, 4, 5, 6, 7, 8].find((p) => !usedPeriods.has(p)) ?? 1;
              setSlotTarget({ day: dayIdx, period: freePeriod });
            }}
            onEventClick={(ev) => {
              setMsg({ type: 'ok', text: `النشاط المحدد: ${ev.title}` });
            }}
          />
        </div>
      ) : (
        data && (
          <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 items-start">
            <WeekPlannedTasksSidebar
              weekDates={data.dates}
              placedItemIds={placedItemIds}
              onDragStartItem={setDraggedItem}
              onDragEndItem={() => setDraggedItem(null)}
            />
            <WeekTimetableGrid
              data={data}
              draggedItem={draggedItem}
              onAddCustom={(day, period) => setSlotTarget({ day, period })}
              onClearSlot={(day, period) =>
                void act((w) => programService.clearWeekSlot(w, day, period))
              }
              onMoveSlot={(from, to) =>
                void act((w) => programService.putWeekSlot(w, to.day, to.period, { moveFrom: from }))
              }
              onDropItem={(item, day, period) => {
                setDraggedItem(null);
                void act((w) =>
                  programService.putWeekSlot(w, day, period, { programItemId: item.id }),
                );
              }}
              onMarkTaskDone={(programItemId) => void markTaskDone(programItemId)}
            />
          </div>
        )
      )}

      <OdooConfirmDialog
        open={fillConfirmOpen}
        onOpenChange={setFillConfirmOpen}
        title="الملء التلقائي للبرنامج الأسبوعي"
        description="سيقوم النظام بجدولة الأنشطة تلقائياً في الساعات الشاغرة للأسبوع الحالي وفق الإسناد التربوي."
        confirmLabel="بدء الملء التلقائي"
        onConfirm={autoFill}
      />

      <WeekSlotModal
        open={slotTarget !== null}
        day={slotTarget?.day ?? 0}
        period={slotTarget?.period ?? 1}
        onClose={() => setSlotTarget(null)}
        onSave={(day, period, input) =>
          act((w) => programService.putWeekSlot(w, day, period, input))
        }
      />
    </div>
  );
}
