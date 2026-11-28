'use client';

import type { ProgramItemView } from '@oriachad/shared';
import { ArrowLeft, Calendar, CalendarDays } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { formatDateRangeAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';

const TASK_STATUS_LABEL: Record<string, { label: string; dotClass: string; textClass: string }> = {
  DONE: {
    label: 'منجز',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-700',
  },
  IN_PROGRESS: {
    label: 'قيد التنفيذ',
    dotClass: 'bg-blue-500',
    textClass: 'text-blue-700',
  },
  PAUSED: {
    label: 'متوقف',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700',
  },
  PLANNED: {
    label: 'مبرمج',
    dotClass: 'bg-sky-500',
    textClass: 'text-muted-foreground',
  },
};

export function WeekTasksCard({ tasks }: { tasks: ProgramItemView[] }) {
  return (
    <section className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
            <CalendarDays className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-sm font-bold text-foreground">مهام هذا الأسبوع</h2>
            <p className="text-xs text-muted-foreground">من البرنامج السنوي والأسبوعي</p>
          </div>
        </div>
        <span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums text-muted-foreground">
          {tasks.length}
        </span>
      </div>

      {tasks.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <span className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-muted/70 text-muted-foreground">
            <Calendar className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold text-foreground">لا توجد مهام مبرمجة هذا الأسبوع</p>
          <p className="mt-1 text-xs text-muted-foreground">
            يمكنك الاطلاع على برنامج السنة وجدولة مهام الأسبوع
          </p>
          <Button asChild variant="outline" size="sm" className="mt-4 h-8 gap-1.5 rounded-lg text-xs">
            <Link href="/program/week">
              <span>فتح برنامج الأسبوع</span>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {tasks.map((item) => {
            const meta = TASK_STATUS_LABEL[item.status] ?? TASK_STATUS_LABEL.PLANNED!;
            const isDone = item.status === 'DONE';
            const pct = item.progress.total
              ? Math.round((item.progress.done / item.progress.total) * 100)
              : 0;

            return (
              <li key={item.id}>
                <Link
                  href={`/program/tasks/${item.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-background p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span
                      className={cn('size-2 shrink-0 rounded-full', meta.dotClass)}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          'truncate text-sm font-medium text-foreground',
                          isDone && 'line-through text-muted-foreground',
                        )}
                      >
                        {item.titleAr}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span dir="ltr">{formatDateRangeAr(item.plannedStart, item.plannedEnd)}</span>
                        {item.progress.total > 0 && (
                          <span className="tabular-nums">• {pct}%</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className={cn('shrink-0 text-xs font-medium', meta.textClass)}>
                    {meta.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
