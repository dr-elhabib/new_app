'use client';

import Link from 'next/link';
import { ArrowUpLeft, CheckCircle2, Pencil, Plus } from 'lucide-react';
import type { FollowUpKind, TimelineEntry } from '@oriachad/shared';
import {
  formatArabicDate,
  INTERVIEW_STATUS_META,
  OUTCOME_AR,
} from './follow-up-formatters';

export type FollowUpInterviewEntry = Extract<TimelineEntry, { kind: 'INTERVIEW' }>;

export interface FollowUpInterviewsSectionProps {
  interviews: FollowUpInterviewEntry[];
  followUpKind?: FollowUpKind;
  canAddInterview: boolean;
  onAddInterview: () => void;
}

export function FollowUpInterviewsSection({
  interviews,
  followUpKind,
  canAddInterview,
  onAddInterview,
}: FollowUpInterviewsSectionProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-foreground">
            سجل المقابلات ضمن هذه المتابعة
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            كل مقابلة موثقة بنتيجتها وتوصياتها دون تكرار نص التشخيص
          </p>
        </div>
        {canAddInterview && (
          <button
            type="button"
            onClick={onAddInterview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 transition-colors cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>إضافة مقابلة</span>
          </button>
        )}
      </div>

      {interviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-5 text-center text-xs text-muted-foreground">
          لا توجد مقابلات مسجلة ضمن هذه المتابعة بعد.
        </div>
      ) : (
        <div className="space-y-3">
          {interviews.map((entry) => {
            const statusKey = entry.status || (entry.outcome ? 'DONE' : 'SCHEDULED');
            const statusMeta =
              INTERVIEW_STATUS_META[statusKey] ?? INTERVIEW_STATUS_META.SCHEDULED!;

            return (
              <div
                key={entry.interviewId}
                className="group rounded-2xl border border-border/80 bg-card p-4 shadow-2xs space-y-3 transition-[border-color,background-color,box-shadow] hover:border-primary/40 hover:bg-muted/20 hover:shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-foreground">
                      مقابلة رقم {entry.number}
                    </span>
                    <span className="rounded-md bg-muted/80 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {followUpKind === 'GROUP' ? 'جماعية' : 'فردية مع التلميذ'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${statusMeta.dotClass}`}
                        aria-hidden="true"
                      />
                      <span>{statusMeta.label}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-muted-foreground">
                      {formatArabicDate(entry.date)}
                    </span>
                    <Link
                      href={`/casework/interviews/${entry.interviewId}`}
                      className="inline-flex items-center gap-1 font-semibold text-foreground group-hover:text-primary hover:text-primary transition-colors"
                    >
                      <span>عرض</span>
                      <ArrowUpLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                  </div>
                </div>

                <div className="border-t border-border/60 pt-2.5">
                  {entry.outcome ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="size-3.5" />
                      <span>
                        النتيجة: {OUTCOME_AR[entry.outcome] ?? entry.outcome}
                      </span>
                    </span>
                  ) : (
                    <Link
                      href={`/casework/interviews/${entry.interviewId}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:text-amber-800 hover:underline transition-colors"
                    >
                      <Pencil className="size-3.5" />
                      <span>لم تُسجل النتيجة بعد – أضف النتيجة</span>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
