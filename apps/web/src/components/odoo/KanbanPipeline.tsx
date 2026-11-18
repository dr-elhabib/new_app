'use client';

import { AlertCircle, CheckCircle2, Clock, User, Users } from 'lucide-react';
import Link from 'next/link';
import type { FollowUpRow } from '@oriachad/shared';
import { cn } from '@/lib/utils';

const KIND_AR: Record<string, string> = { INDIVIDUAL: 'فردية', GROUP: 'جماعية' };

export interface KanbanPipelineProps {
  items: FollowUpRow[];
  className?: string;
}

interface PipelineStage {
  id: string;
  label: string;
  description: string;
  icon: typeof Clock;
  headerColor: string;
  dotColor: string;
  filter: (item: FollowUpRow) => boolean;
}

const STAGES: PipelineStage[] = [
  {
    id: 'active',
    label: 'متابعات نشطة',
    description: 'حالات مفتوحة قيد التدخل المنتظم',
    icon: Clock,
    headerColor: 'border-t-blue-500',
    dotColor: 'bg-blue-500',
    filter: (item) => item.status === 'OPEN' && !item.stale,
  },
  {
    id: 'stale',
    label: 'متوقفة / بحاجة تدخل',
    description: 'تجاوزت 30 يوماً دون تسجيل نشاط',
    icon: AlertCircle,
    headerColor: 'border-t-amber-500',
    dotColor: 'bg-amber-500',
    filter: (item) => item.status === 'OPEN' && item.stale,
  },
  {
    id: 'closed',
    label: 'مكتملة ومحالة',
    description: 'تم حلها أو تحويلها لجهات مختصة',
    icon: CheckCircle2,
    headerColor: 'border-t-emerald-500',
    dotColor: 'bg-emerald-500',
    filter: (item) => item.status !== 'OPEN',
  },
];

export function KanbanPipeline({ items, className }: KanbanPipelineProps) {
  return (
    <div
      role="region"
      aria-label="لوحة مراحل المتابعة"
      className={cn('grid grid-cols-1 md:grid-cols-3 gap-4 items-start', className)}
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
            {/* Column Header */}
            <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
              <div className="flex items-center gap-2">
                <span className={cn('size-2 rounded-full', stage.dotColor)} aria-hidden="true" />
                <h3 className="font-bold text-xs text-foreground">{stage.label}</h3>
              </div>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold tabular-nums text-secondary-foreground">
                {stageItems.length}
              </span>
            </div>

            {/* Column Cards */}
            <div className="mt-3 flex flex-col gap-2.5 min-h-[140px]">
              {stageItems.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border/80 p-6 text-center text-xs text-muted-foreground">
                  <Icon className="mb-1 size-5 opacity-40" aria-hidden="true" />
                  <span>لا توجد حالات في هذه المرحلة</span>
                </div>
              ) : (
                stageItems.map((item) => (
                  <div
                    key={item.id}
                    data-testid="kanban-follow-up-card"
                    className="group relative flex flex-col justify-between rounded-lg border border-border bg-card p-3 shadow-2xs transition-colors hover:border-primary/50 hover:shadow-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/casework/follow-ups/${item.id}`}
                          className="font-bold text-xs text-foreground hover:text-primary transition-colors line-clamp-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
                        >
                          <span className="text-muted-foreground font-mono text-[10px]">#{item.number}</span>{' '}
                          {item.titleAr}
                        </Link>
                        <div className="flex items-center gap-1 shrink-0">
                          {item.kind === 'GROUP' && (
                            <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-800">
                              {KIND_AR[item.kind]}
                            </span>
                          )}
                          {item.stale && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              متوقفة
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        {item.kind === 'GROUP' ? (
                          <Users className="size-3 shrink-0" aria-hidden="true" />
                        ) : (
                          <User className="size-3 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{item.kind === 'GROUP' ? item.groupName : item.studentName}</span>
                      </div>

                      {item.diagnosisTitle && (
                        <div className="mt-1 text-[10px] text-muted-foreground truncate">
                          التشخيص: {item.diagnosisTitle}
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
                      <span className="tabular-nums">آخر نشاط: {item.lastActivityOn}</span>
                      <Link
                        href={`/casework/follow-ups/${item.id}`}
                        className="font-semibold text-primary hover:underline"
                      >
                        عرض ←
                      </Link>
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
