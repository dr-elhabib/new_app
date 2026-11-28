'use client';

import type { FollowUpRow } from '@oriachad/shared';
import { ArrowLeft, Clock, ListChecks } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { diffDays } from '@/lib/dashboard-format';

export function StaleFollowUpsCard({
  today,
  followUps,
}: {
  today: string;
  followUps: FollowUpRow[];
}) {
  return (
    <section className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
            <Clock className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-sm font-bold text-foreground">متابعات متوقفة</h2>
            <p className="text-xs text-muted-foreground">حالات لم تُحدّث منذ أكثر من 30 يوماً</p>
          </div>
        </div>
        <span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums text-muted-foreground">
          {followUps.length}
        </span>
      </div>

      {followUps.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <span className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-muted/70 text-muted-foreground">
            <ListChecks className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold text-foreground">لا توجد متابعات متوقفة</p>
          <p className="mt-1 text-xs text-muted-foreground">
            جميع حالات المتابعة الفردية محدثة بانتظام
          </p>
          <Button asChild variant="outline" size="sm" className="mt-4 h-8 gap-1.5 rounded-lg text-xs">
            <Link href="/casework/follow-ups">
              <span>المتابعات الفردية</span>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {followUps.map((f) => {
            const staleDays = diffDays(f.lastActivityOn, today);
            const targetName = f.studentName ?? f.groupName ?? `متابعة ${f.number}`;
            return (
              <li
                key={f.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {targetName}
                    </span>
                    {f.diagnosisTitle && (
                      <span className="rounded-md bg-white/90 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground ring-1 ring-border/70">
                        {f.diagnosisTitle}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground tabular-nums">
                    {f.titleAr} • منذ {staleDays} {staleDays === 1 ? 'يوم' : staleDays <= 10 ? 'أيام' : 'يوماً'}
                  </p>
                </div>

                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 rounded-lg border-amber-300 bg-white px-3 text-xs text-amber-900 hover:bg-amber-100/70"
                >
                  <Link href={`/casework/follow-ups/${f.id}`}>معاينة</Link>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
