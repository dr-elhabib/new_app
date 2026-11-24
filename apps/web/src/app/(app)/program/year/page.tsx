'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  isHoliday,
  type ProgramItemView,
  type SchoolYearDto,
  schoolWeekOf,
  type SettableTaskStatus,
  settableTaskStatusEnum,
  type TaskStatus,
  type UpdateProgramItemInput,
  weekDates,
} from '@oriachad/shared';
import { getSelectedYearId, useSession } from '@/lib/session';
import { programService } from '@/services/program.service';
import { schoolYearsService } from '@/services/school-years.service';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { PromptDialog } from '@/components/ui/prompt-dialog';

const STATUS_LABELS: Record<TaskStatus, string> = {
  PLANNED: 'مخطط',
  IN_PROGRESS: 'قيد الإنجاز',
  PAUSED: 'متوقف مؤقتًا',
  DONE: 'منجز',
  CANCELLED: 'ملغى',
  NOT_COMPLETED: 'غير مكتمل',
};

const STATUS_COLORS: Record<TaskStatus, string> = {
  PLANNED: 'bg-slate-400',
  IN_PROGRESS: 'bg-blue-500',
  PAUSED: 'bg-amber-500',
  DONE: 'bg-emerald-500',
  CANCELLED: 'bg-zinc-300',
  NOT_COMPLETED: 'bg-rose-400',
};

const MONTHS_AR = [
  'جانفي',
  'فيفري',
  'مارس',
  'أفريل',
  'ماي',
  'جوان',
  'جويلية',
  'أوت',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const WEEK_PX = 28;

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y!, m! - 1, d!) + days * 86400000);
  return t.toISOString().slice(0, 10);
}

interface Drag {
  id: number;
  mode: 'move' | 'resize';
  startX: number;
  deltaWeeks: number;
}

export default function YearProgramPage() {
  const { session } = useSession();
  const yearId = getSelectedYearId() ?? session?.currentYearId ?? null;
  const [year, setYear] = useState<SchoolYearDto | null>(null);
  const [holidays, setHolidays] = useState<Array<{ startsOn: string; endsOn: string }>>([]);
  const [items, setItems] = useState<ProgramItemView[]>([]);
  const [view, setView] = useState<'timeline' | 'list'>('timeline');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [search, setSearch] = useState('');
  const [groupByStatus, setGroupByStatus] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [statusPrompt, setStatusPrompt] = useState<{
    item: ProgramItemView;
    status: SettableTaskStatus;
  } | null>(null);
  const dragRef = useRef<Drag | null>(null);

  const load = useCallback(() => {
    programService
      .yearItems({ status: statusFilter, q: search })
      .then(setItems)
      .catch((e: unknown) =>
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل التحميل.' }),
      );
  }, [statusFilter, search]);

  useEffect(load, [load]);

  useEffect(() => {
    if (!yearId) return;
    schoolYearsService
      .listPublished()
      .then((ys) => setYear(ys.find((y) => y.id === yearId) ?? null))
      .catch(() => undefined);
    // The calendar only shades holidays on the timeline; without it the program still works.
    schoolYearsService
      .calendar(yearId)
      .then((c) => setHolidays(c.holidays))
      .catch(() => undefined);
  }, [yearId]);

  const weeks = useMemo(() => {
    if (!year) return [];
    const count = schoolWeekOf(year.endsOn, year.startsOn);
    return Array.from({ length: count }, (_, i) => {
      const days = weekDates(i + 1, year.startsOn);
      return {
        n: i + 1,
        first: days[0]!,
        month: Number(days[0]!.slice(5, 7)) - 1,
        holiday: days.every((d) => isHoliday(d, holidays)),
      };
    });
  }, [year, holidays]);

  const months = useMemo(() => {
    const out: Array<{ month: number; span: number }> = [];
    for (const w of weeks) {
      const last = out[out.length - 1];
      if (last && last.month === w.month) last.span++;
      else out.push({ month: w.month, span: 1 });
    }
    return out;
  }, [weeks]);

  const build = async () => {
    try {
      const r = await programService.buildYear();
      setMsg({ type: 'ok', text: `أُضيفت ${r.created} بطاقة إلى البرنامج (${r.skipped} موجودة).` });
      load();
    } catch (e: unknown) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل البناء.' });
    }
  };

  const patch = async (id: number, body: UpdateProgramItemInput) => {
    try {
      const updated = await programService.updateYearItem(id, body);
      setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
    } catch (e: unknown) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل الحفظ.' });
      load();
    }
  };

  const changeStatus = (item: ProgramItemView, status: SettableTaskStatus) => {
    if (status === 'CANCELLED' || status === 'NOT_COMPLETED') {
      setStatusPrompt({ item, status });
      return;
    }
    void patch(item.id, { status, statusReason: null });
  };

  // Pointer drag: whole weeks only. In RTL, moving the pointer left means later weeks.
  const onPointerDown = (e: React.PointerEvent, id: number, mode: Drag['mode']) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const d = { id, mode, startX: e.clientX, deltaWeeks: 0 };
    dragRef.current = d;
    setDrag(d);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const deltaWeeks = Math.round((d.startX - e.clientX) / WEEK_PX);
    if (deltaWeeks !== d.deltaWeeks) {
      dragRef.current = { ...d, deltaWeeks };
      setDrag(dragRef.current);
    }
  };
  const onPointerUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!d || d.deltaWeeks === 0) return;
    const item = items.find((i) => i.id === d.id);
    if (!item) return;
    const shift = d.deltaWeeks * 7;
    if (d.mode === 'move') {
      void patch(item.id, {
        plannedStart: addDays(item.plannedStart, shift),
        plannedEnd: addDays(item.plannedEnd, shift),
      });
    } else {
      const end = addDays(item.plannedEnd, shift);
      if (end >= item.plannedStart) void patch(item.id, { plannedEnd: end });
    }
  };

  const filteredItems = useMemo(() => {
    return [...items].sort((a, b) => {
      if (groupByStatus) {
        const comp = a.status.localeCompare(b.status);
        if (comp !== 0) return comp;
      }
      return a.plannedStart.localeCompare(b.plannedStart);
    });
  }, [items, groupByStatus]);

  const barFor = (item: ProgramItemView) => {
    if (!year) return null;
    let start = schoolWeekOf(item.plannedStart, year.startsOn);
    let end = schoolWeekOf(item.plannedEnd, year.startsOn);
    if (drag?.id === item.id) {
      if (drag.mode === 'move') {
        start += drag.deltaWeeks;
        end += drag.deltaWeeks;
      } else {
        end = Math.max(start, end + drag.deltaWeeks);
      }
    }
    return { right: (start - 1) * WEEK_PX, width: (end - start + 1) * WEEK_PX };
  };

  return (
    <div className="space-y-4">
      <h1 className="sr-only">البرنامج السنوي</h1>
      <ControlPanel
        breadcrumbs={[{ label: 'البرنامج السنوي' }]}
        searchPlaceholder="بحث في مهام البرنامج السنوي..."
        searchQuery={search}
        onSearchChange={setSearch}
        filterOptions={Object.entries(STATUS_LABELS).map(([k, v]) => ({
          id: k,
          label: v,
          active: statusFilter === k,
        }))}
        onFilterToggle={(id) => {
          setStatusFilter((prev) => (prev === id ? '' : (id as TaskStatus)));
        }}
        groupByOptions={[
          { id: 'status', label: 'الحالة', active: groupByStatus },
        ]}
        onGroupByToggle={(id) => {
          if (id === 'status') setGroupByStatus((prev) => !prev);
        }}
        activeFilters={
          statusFilter
            ? [
                {
                  id: statusFilter,
                  label: STATUS_LABELS[statusFilter] || statusFilter,
                },
              ]
            : []
        }
        onFilterRemove={() => setStatusFilter('')}
        primaryAction={{
          label: 'بناء من البطاقات',
          onClick: build,
        }}
        secondaryActions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex border border-input rounded-md overflow-hidden text-xs bg-card" role="tablist">
              {(['timeline', 'list'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={`px-3 py-1.5 font-medium transition-colors ${
                    view === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {v === 'timeline' ? 'الخط الزمني' : 'القائمة'}
                </button>
              ))}
            </div>
            <Link
              href="/program/week"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
            >
              البرنامج الأسبوعي
            </Link>
            <Link
              href="/casework/cards"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
            >
              البطاقات التقنية
            </Link>
          </div>
        }
      />

      {msg && (
        <div
          className={`p-3 rounded-md text-sm border ${
            msg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-destructive/10 text-destructive border-destructive/20'
          }`}
        >
          {msg.text}
        </div>
      )}

      {items.length === 0 ? (
        <div className="p-12 text-center text-sm text-muted-foreground border border-dashed rounded-md">
          البرنامج فارغ. اضغط «بناء من البطاقات» لوضع بطاقاتك على السنة.
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="p-12 text-center text-sm text-muted-foreground border border-dashed rounded-md">
          لا توجد مهام مطابقة لمعايير البحث والتصفية.
        </div>
      ) : view === 'timeline' ? (
        <div
          className="overflow-x-auto border rounded-lg"
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        >
          <div style={{ width: 220 + weeks.length * WEEK_PX }} className="min-w-full">
            <div className="flex border-b text-xs font-semibold bg-muted/50">
              <div className="w-[220px] shrink-0 p-2">النشاط</div>
              {months.map((m, i) => (
                <div
                  key={i}
                  style={{ width: m.span * WEEK_PX }}
                  className="p-2 border-s text-center"
                >
                  {MONTHS_AR[m.month]}
                </div>
              ))}
            </div>
            {filteredItems.map((item) => {
              const bar = barFor(item);
              return (
                <div key={item.id} className="flex border-b h-10 items-center">
                  <div className="w-[220px] shrink-0 px-2 text-sm truncate" title={item.titleAr}>
                    {item.overdue && (
                      <span className="text-rose-600 me-1" title="متأخر">
                        ●
                      </span>
                    )}
                    <Link href={`/program/tasks/${item.id}`} className="hover:underline">
                      {item.titleAr}
                    </Link>
                  </div>
                  <div className="relative h-full" style={{ width: weeks.length * WEEK_PX }}>
                    {weeks.map((w) =>
                      w.holiday ? (
                        <div
                          key={w.n}
                          className="absolute inset-y-0 bg-zinc-100"
                          style={{ right: (w.n - 1) * WEEK_PX, width: WEEK_PX }}
                          aria-hidden
                        />
                      ) : null,
                    )}
                    {bar && (
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label={`${item.titleAr}: ${item.plannedStart} → ${item.plannedEnd}`}
                        onPointerDown={(e) => onPointerDown(e, item.id, 'move')}
                        className={`absolute top-2 h-6 rounded cursor-grab touch-none ${STATUS_COLORS[item.status]}`}
                        style={{ right: bar.right, width: bar.width }}
                      >
                        <span
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            onPointerDown(e, item.id, 'resize');
                          }}
                          className="absolute inset-y-0 left-0 w-2 cursor-ew-resize bg-black/20 rounded-l"
                          aria-hidden
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <table className="w-full text-sm border rounded-lg">
          <thead className="bg-muted/50">
            <tr>
              <th className="p-2 text-start">النشاط</th>
              <th className="p-2 text-start">من</th>
              <th className="p-2 text-start">إلى</th>
              <th className="p-2 text-start">التقدم</th>
              <th className="p-2 text-start">الحالة</th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.map((item) => {
              const pct = item.progress.total
                ? Math.round((item.progress.done / item.progress.total) * 100)
                : 0;
              return (
                <tr key={item.id} className="border-t">
                  <td className="p-2">
                    <Link href={`/program/tasks/${item.id}`} className="hover:underline">
                      {item.titleAr}
                    </Link>
                    {item.overdue && (
                      <span className="ms-2 px-1.5 py-0.5 rounded text-xs bg-rose-100 text-rose-700">
                        متأخر
                      </span>
                    )}
                    {item.statusReason && (
                      <div className="text-xs text-muted-foreground">{item.statusReason}</div>
                    )}
                  </td>
                  <td className="p-2 font-mono">{item.plannedStart}</td>
                  <td className="p-2 font-mono">{item.plannedEnd}</td>
                  <td className="p-2 w-40">
                    <div className="h-2 bg-muted rounded" aria-label={`${pct}%`}>
                      <div className="h-2 bg-emerald-500 rounded" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {item.progress.done}/{item.progress.total}
                    </span>
                  </td>
                  <td className="p-2">
                    <select
                      aria-label="الحالة"
                      value={item.status}
                      disabled={item.status === 'DONE'}
                      onChange={(e) => {
                        // DONE is display-only (it comes from completing the task), so only settable
                        // statuses reach the API.
                        const next = settableTaskStatusEnum.options.find((s) => s === e.target.value);
                        if (next) changeStatus(item, next);
                      }}
                      className="border rounded p-1 text-xs bg-background"
                    >
                      {Object.entries(STATUS_LABELS)
                        .filter(([k]) => k !== 'DONE' || item.status === 'DONE')
                        .map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <PromptDialog
        open={statusPrompt !== null}
        onOpenChange={(open) => {
          if (!open) setStatusPrompt(null);
        }}
        title="تغيير حالة المهمة"
        fields={[{ name: 'reason', label: 'السبب (إلزامي)', required: true }]}
        onSubmit={(values) => {
          if (!statusPrompt) return;
          const statusReason = values.reason?.trim() || null;
          void patch(statusPrompt.item.id, { status: statusPrompt.status, statusReason });
          setStatusPrompt(null);
        }}
      />
    </div>
  );
}
