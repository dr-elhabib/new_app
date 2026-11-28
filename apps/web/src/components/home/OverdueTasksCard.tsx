'use client';

import type { ProgramItemView } from '@oriachad/shared';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { diffDays } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';

export function OverdueTasksCard({
  today,
  tasks,
}: {
  today: string;
  tasks: ProgramItemView[];
}) {
  const hasOverdue = tasks.length > 0;

  return (
    <section
      className={cn(
        'flex flex-col rounded-xl border p-5 shadow-2xs',
        hasOverdue
          ? 'border-destructive/20 bg-destructive/10'
          : 'border-border bg-card',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              'flex size-9 shrink-0 items-center justify-center rounded-xl',
              hasOverdue
                ? 'bg-destructive/15 text-destructive'
                : 'bg-emerald-50 text-emerald-600',
            )}
          >
            {hasOverdue ? (
              <AlertTriangle className="size-4" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2
                className={cn(
                  'font-display text-sm font-bold',
                  hasOverdue ? 'text-destructive' : 'text-foreground',
                )}
              >
                مهام متأخرة
              </h2>
              <StatusBadge status={hasOverdue ? 'danger' : 'success'}>
                {hasOverdue ? 'متأخر' : 'على المسار'}
              </StatusBadge>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              الأنشطة التي تجاوزت موعدها المبرمج
            </p>
          </div>
        </div>
        <span
          className={cn(
            'flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
            hasOverdue
              ? 'bg-destructive/15 text-destructive'
              : 'bg-emerald-50 text-emerald-700',
          )}
        >
          {tasks.length}
        </span>
      </div>

      {!hasOverdue ? (
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <span className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold text-foreground">لا توجد مهام متأخرة</p>
          <p className="mt-1 text-xs text-muted-foreground">
            جميع مهامك تسير وفق الخطة الزمنية المبرمجة
          </p>
          <Button asChild variant="outline" size="sm" className="mt-4 h-8 rounded-lg text-xs">
            <Link href="/program/week">مراجعة البرنامج</Link>
          </Button>
        </div>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {tasks.map((item) => {
            const overdueDays = diffDays(item.plannedEnd, today);
            return (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-background/95 p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.categoryCode && (
                      <span className="rounded-md border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                        {item.categoryCode}
                      </span>
                    )}
                    <span className="truncate text-sm font-semibold text-foreground">
                      {item.titleAr}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-destructive tabular-nums">
                    متأخر {overdueDays} {overdueDays === 1 ? 'يوم' : overdueDays <= 10 ? 'أيام' : 'يوماً'}
                  </p>
                </div>

                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 rounded-lg border-destructive/30 px-3 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Link href={`/program/tasks/${item.id}`}>تحديث</Link>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
