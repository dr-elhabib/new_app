'use client';

import { type InterviewView, formatClassCodeAr } from '@oriachad/shared';
import { CalendarPlus, MessageSquare, Plus } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { formatDayAr, formatTimeAr } from '@/lib/dashboard-format';

function interviewTitle(item: InterviewView): string {
  if (item.student?.fullName) return item.student.fullName;
  if (item.group?.nameAr) return item.group.nameAr;
  return item.formattedNumber ?? `مقابلة ${item.number}`;
}

function interviewSubtitle(item: InterviewView): string {
  const kindLabel =
    item.kind === 'GROUP'
      ? 'جماعية'
      : item.withParent
        ? 'مع الولي'
        : 'فردية مع التلميذ';
  const time = formatTimeAr(item.scheduledAt);
  return time ? `${kindLabel} • ${time}` : kindLabel;
}

export function TodayInterviewsCard({
  today,
  interviews,
  onScheduleInterview,
}: {
  today: string;
  interviews: InterviewView[];
  onScheduleInterview?: () => void;
}) {
  return (
    <section className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <MessageSquare className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-sm font-bold text-foreground">مقابلات اليوم</h2>
            <p className="text-xs text-muted-foreground">{formatDayAr(today)}</p>
          </div>
        </div>
        <span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums text-muted-foreground">
          {interviews.length}
        </span>
      </div>

      {interviews.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <span className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-muted/70 text-muted-foreground">
            <CalendarPlus className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold text-foreground">لا توجد مقابلات مبرمجة اليوم</p>
          <p className="mt-1 text-xs text-muted-foreground">
            ابدأ بجدولة مقابلة إرشادية فردية أو جماعية
          </p>
          {onScheduleInterview ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onScheduleInterview}
              className="mt-4 h-8 gap-1.5 rounded-lg text-xs"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>جدولة مقابلة</span>
            </Button>
          ) : (
            <Button asChild variant="outline" size="sm" className="mt-4 h-8 gap-1.5 rounded-lg text-xs">
              <Link href="/casework/interviews">
                <Plus className="size-3.5" aria-hidden="true" />
                <span>جدولة مقابلة</span>
              </Link>
            </Button>
          )}
        </div>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {interviews.map((item) => {
            const isInProgress = item.status === 'IN_PROGRESS';
            const isDone = item.status === 'DONE';
            const isCancelled = item.status === 'CANCELLED';

            return (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-background p-3 transition-colors hover:border-border"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {interviewTitle(item)}
                    </span>
                    {item.student?.classCode && (
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {formatClassCodeAr(item.student.classCode)}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{interviewSubtitle(item)}</p>
                </div>

                {isInProgress ? (
                  <Button asChild size="sm" className="h-8 shrink-0 rounded-lg px-3 text-xs">
                    <Link href={`/casework/interviews/${item.id}`}>متابعة</Link>
                  </Button>
                ) : isDone ? (
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className="h-8 shrink-0 rounded-lg px-2.5 text-xs text-emerald-700 hover:bg-emerald-50"
                  >
                    <Link href={`/casework/interviews/${item.id}`}>منجزة</Link>
                  </Button>
                ) : isCancelled ? (
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className="h-8 shrink-0 rounded-lg px-2.5 text-xs text-muted-foreground"
                  >
                    <Link href={`/casework/interviews/${item.id}`}>ملغاة</Link>
                  </Button>
                ) : (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-8 shrink-0 rounded-lg px-3 text-xs"
                  >
                    <Link href={`/casework/interviews/${item.id}`}>بدء</Link>
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
