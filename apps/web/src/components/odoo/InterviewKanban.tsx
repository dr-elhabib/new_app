'use client';

import { Calendar, CheckCircle2, Clock, Play, Radio, XCircle } from 'lucide-react';
import Link from 'next/link';
import { isParentInterview, type InterviewView } from '@oriachad/shared';
import { cn } from '@/lib/utils';

export interface InterviewKanbanProps {
  items: InterviewView[];
  onStart?: (id: number) => void;
  onCancel?: (id: number) => void;
  className?: string;
}

const OUTCOME_AR: Record<string, string> = {
  RESOLVED: 'تم الحل',
  CONTINUE: 'متابعة',
  REFERRED: 'تحويل',
};

interface PipelineStage {
  id: string;
  label: string;
  description: string;
  icon: typeof Clock;
  headerColor: string;
  dotColor: string;
  filter: (item: InterviewView) => boolean;
}

const STAGES: PipelineStage[] = [
  {
    id: 'scheduled',
    label: 'مقابلات مبرمجة',
    description: 'في انتظار الإجراء',
    icon: Calendar,
    headerColor: 'border-t-amber-500',
    dotColor: 'bg-amber-500',
    filter: (item) => item.status === 'SCHEDULED',
  },
  {
    id: 'in_progress',
    label: 'جارية الآن',
    description: 'قيد التنفيذ والتوثيق',
    icon: Radio,
    headerColor: 'border-t-sky-500',
    dotColor: 'bg-sky-500',
    filter: (item) => item.status === 'IN_PROGRESS',
  },
  {
    id: 'done',
    label: 'مقابلات منجزة',
    description: 'تم الإنجاز وتوثيق النتيجة',
    icon: CheckCircle2,
    headerColor: 'border-t-emerald-500',
    dotColor: 'bg-emerald-500',
    filter: (item) => item.status === 'DONE',
  },
  {
    id: 'cancelled',
    label: 'مقابلات ملغاة',
    description: 'ألغيت قبل الإنجاز',
    icon: XCircle,
    headerColor: 'border-t-muted-foreground',
    dotColor: 'bg-muted-foreground',
    filter: (item) => item.status === 'CANCELLED',
  },
];

export function InterviewKanban({ items, onStart, onCancel, className }: InterviewKanbanProps) {
  return (
    <div
      role="region"
      aria-label="لوحة مراحل المقابلات"
      className={cn('grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start', className)}
    >
      {STAGES.map((stage) => {
        const stageItems = items.filter(stage.filter);
        const Icon = stage.icon;

        return (
          <div
            key={stage.id}
            className={cn(
              'flex flex-col rounded-xl border border-border bg-card/40 p-3.5 shadow-2xs border-t-4',
              stage.headerColor,
            )}
          >
            <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
              <div className="flex items-center gap-2">
                <span className={cn('size-2 rounded-full', stage.dotColor)} aria-hidden="true" />
                <h3 className="font-bold text-xs text-foreground">{stage.label}</h3>
              </div>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold tabular-nums text-secondary-foreground">
                {stageItems.length}
              </span>
            </div>

            <div className="mt-3 flex flex-col gap-2.5 min-h-[140px]">
              {stageItems.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border/80 p-6 text-center text-xs text-muted-foreground">
                  <Icon className="mb-1 size-5 opacity-40" aria-hidden="true" />
                  <span>لا توجد مقابلات في هذه المرحلة</span>
                </div>
              ) : (
                stageItems.map((item) => (
                  <div
                    key={item.id}
                    data-testid="kanban-interview-card"
                    className="group relative flex flex-col justify-between rounded-lg border border-border bg-card p-3 shadow-2xs transition-colors hover:border-primary/50 hover:shadow-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/casework/interviews/${item.id}`}
                          className="font-bold text-xs text-foreground hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
                        >
                          {item.formattedNumber || `#${item.number}`}
                        </Link>
                        {(() => {
                          const parent = item.kind === 'INDIVIDUAL' && isParentInterview(item);
                          const badgeClass =
                            item.kind === 'GROUP'
                              ? 'bg-purple-500/10 text-purple-700 border border-purple-500/20'
                              : parent
                                ? 'bg-amber-500/10 text-amber-800 border border-amber-500/20'
                                : 'bg-blue-500/10 text-blue-700 border border-blue-500/20';
                          const badgeLabel =
                            item.kind === 'GROUP' ? 'جماعية' : parent ? 'مع الولي' : 'فردية';
                          return (
                            <span
                              className={`shrink-0 inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium ${badgeClass}`}
                            >
                              {badgeLabel}
                            </span>
                          );
                        })()}
                      </div>

                      <div className="mt-1.5 text-[11px] font-medium text-foreground">
                        {item.kind === 'INDIVIDUAL'
                          ? item.student?.fullName || 'غير محدد'
                          : item.group?.nameAr || 'فوج تلاميذ'}
                      </div>
                      {item.student?.classCode && (
                        <div className="text-[10px] text-muted-foreground font-mono">
                          {item.student.classCode}
                        </div>
                      )}

                      {item.diagnosisSnapshot && (
                        <div className="mt-1 text-[10px] text-muted-foreground truncate">
                          {item.diagnosisSnapshot.categoryAr} — {item.diagnosisSnapshot.titleAr}
                        </div>
                      )}

                      {item.outcome && (
                        <div className="mt-1.5">
                          <span className="rounded bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800">
                            {OUTCOME_AR[item.outcome] ?? item.outcome}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
                      <span className="tabular-nums">
                        {item.conductedAt
                          ? new Date(item.conductedAt).toLocaleDateString('ar-DZ')
                          : item.scheduledAt
                            ? new Date(item.scheduledAt).toLocaleDateString('ar-DZ')
                            : new Date(item.createdAt).toLocaleDateString('ar-DZ')}
                      </span>
                      <div className="flex items-center gap-2">
                        {item.status === 'SCHEDULED' && onStart && (
                          <button
                            type="button"
                            onClick={() => onStart(item.id)}
                            className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline cursor-pointer"
                          >
                            <Play className="size-2.5 fill-current" aria-hidden="true" />
                            <span>بدء</span>
                          </button>
                        )}
                        <Link
                          href={`/casework/interviews/${item.id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          فتح ←
                        </Link>
                        {item.status !== 'CANCELLED' && onCancel && (
                          <button
                            type="button"
                            onClick={() => onCancel(item.id)}
                            className="font-medium text-destructive hover:underline"
                          >
                            إلغاء
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
