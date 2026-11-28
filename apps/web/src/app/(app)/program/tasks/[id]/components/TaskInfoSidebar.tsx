'use client';

import { CalendarCog, FileText, Sparkles } from 'lucide-react';
import { SchoolType, type TaskStepView, type TaskView } from '@oriachad/shared';
import { MONTHS_AR } from '../../../year/components/year-program-helpers';

const AUDIENCE_LABELS: Record<SchoolType | 'ALL', string> = {
  [SchoolType.PRIMARY]: 'التعليم الابتدائي',
  [SchoolType.MIDDLE]: 'التعليم المتوسط',
  [SchoolType.SECONDARY]: 'التعليم الثانوي',
  ALL: 'جميع الأطوار',
};

function formatRunSchedule(runMonth?: number | null, runWeek?: number | null): string {
  if (!runMonth) return '—';
  const monthName = MONTHS_AR[runMonth - 1];
  if (!monthName) return '—';
  return runWeek ? `${monthName} - الأسبوع ${runWeek}` : monthName;
}

function formatAutoVerifyLabel(steps: TaskStepView[]): string | null {
  const checkPositions = steps.filter((s) => s.kind === 'CHECK').map((s) => s.position);
  if (checkPositions.length === 0) return null;
  if (checkPositions.length === 1) return `مفعّل للخطوة ${checkPositions[0]}`;
  if (checkPositions.length === 2) {
    return `مفعّل للخطوتين ${checkPositions[0]} و ${checkPositions[1]}`;
  }
  return `مفعّل لـ ${checkPositions.length} خطوات`;
}

export interface TaskInfoSidebarProps {
  task: TaskView;
  onEditDates?: () => void;
}

export function TaskInfoSidebar({ task, onEditDates }: TaskInfoSidebarProps) {
  const autoVerifyLabel = formatAutoVerifyLabel(task.steps);
  const audienceText = task.audience ? (AUDIENCE_LABELS[task.audience] ?? '—') : null;

  return (
    <aside className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
        <div className="flex items-center gap-2">
          <FileText className="size-4 text-muted-foreground" aria-hidden="true" />
          <h3 className="text-sm font-bold text-foreground">بطاقة معلومات المهمة</h3>
        </div>
        {onEditDates && task.status !== 'DONE' && (
          <button
            type="button"
            onClick={onEditDates}
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <CalendarCog className="size-3.5" aria-hidden="true" />
            <span>تعديل الفترة</span>
          </button>
        )}
      </div>

      <dl className="divide-y divide-border text-xs">
        <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
          <dt className="text-muted-foreground">البطاقة المرجعية</dt>
          <dd>
            {task.cardCode ? (
              <span className="inline-flex items-center rounded-md border border-border bg-muted/50 px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                {task.cardCode}
              </span>
            ) : (
              <span className="font-medium text-foreground">—</span>
            )}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3 py-2.5">
          <dt className="text-muted-foreground">المجال</dt>
          <dd className="font-semibold text-foreground text-end">
            {task.categoryNameAr || task.categoryCode || '—'}
          </dd>
        </div>

        {audienceText && (
          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-muted-foreground">الطور المستهدف</dt>
            <dd className="font-semibold text-foreground">{audienceText}</dd>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 py-2.5">
          <dt className="text-muted-foreground">الأسبوع المبرمج</dt>
          <dd className="font-semibold text-foreground">
            {formatRunSchedule(task.runMonth, task.runWeek)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3 py-2.5 last:pb-0">
          <dt className="text-muted-foreground">التحقق التلقائي</dt>
          <dd>
            {autoVerifyLabel ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <Sparkles className="size-3" aria-hidden="true" />
                <span>{autoVerifyLabel}</span>
              </span>
            ) : (
              <span className="font-medium text-muted-foreground">يدوي</span>
            )}
          </dd>
        </div>
      </dl>
    </aside>
  );
}
