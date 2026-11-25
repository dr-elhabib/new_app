'use client';

import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export type OdooStatusbarTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

export interface OdooStatusbarStage {
  value: string;
  label: string;
  fold?: boolean;
  tone?: OdooStatusbarTone;
  icon?: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
}

const ACTIVE_TONE_CLASSES: Record<OdooStatusbarTone, string> = {
  success: 'bg-white border border-emerald-200 text-emerald-700 shadow-sm',
  info: 'bg-white border border-sky-200 text-sky-700 shadow-sm',
  warning: 'bg-white border border-amber-200 text-amber-700 shadow-sm',
  danger: 'bg-white border border-rose-200 text-rose-700 shadow-sm',
  neutral: 'bg-white border border-slate-300 text-slate-800 shadow-sm',
};

const DOT_TONE_CLASSES: Record<OdooStatusbarTone, string> = {
  success: 'bg-emerald-500',
  info: 'bg-sky-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  neutral: 'bg-slate-600',
};

export interface OdooStatusbarProps {
  stages: OdooStatusbarStage[];
  currentValue: string;
  onChange?: (val: string) => void;
  readOnly?: boolean;
  className?: string;
  'aria-label'?: string;
}

export const OdooStatusbar: React.FC<OdooStatusbarProps> = ({
  stages,
  currentValue,
  onChange,
  readOnly = false,
  className,
  'aria-label': ariaLabel = 'مراحل الإجراء',
}) => {
  const visibleStages = React.useMemo(() => {
    return stages.filter((stage) => !stage.fold || stage.value === currentValue);
  }, [stages, currentValue]);

  const currentIndex = React.useMemo(() => {
    return visibleStages.findIndex((s) => s.value === currentValue);
  }, [visibleStages, currentValue]);

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn('odoo-statusbar', className)}
    >
      {visibleStages.map((stage, idx) => {
        const isActive = stage.value === currentValue;
        const isDone = currentIndex !== -1 && idx < currentIndex;
        const isUpcoming = !isActive && !isDone;
        const tone = stage.tone ?? 'success';
        const activeToneClass = isActive ? ACTIVE_TONE_CLASSES[tone] : undefined;
        const dotToneClass = DOT_TONE_CLASSES[tone];
        const StageIcon = stage.icon;

        return (
          <button
            key={stage.value}
            type="button"
            disabled={readOnly}
            aria-current={isActive ? 'step' : undefined}
            aria-label={stage.label}
            onClick={() => {
              if (!readOnly) {
                onChange?.(stage.value);
              }
            }}
            className={cn(
              'odoo-stage text-xs font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:z-10',
              isActive && 'odoo-stage-active',
              activeToneClass,
              isDone && 'odoo-stage-done',
              isUpcoming && 'odoo-stage-todo',
              readOnly && 'cursor-default hover:bg-transparent',
              readOnly && !isActive && 'opacity-75',
            )}
          >
            {isActive && (
              <span className={cn('size-1.5 rounded-full shrink-0', dotToneClass)} aria-hidden="true" />
            )}
            {!isActive && StageIcon && (
              <StageIcon className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
            )}
            {!isActive && !StageIcon && isDone && !readOnly && (
              <Check className="size-3 text-emerald-600 shrink-0" aria-hidden="true" />
            )}
            <span>{stage.label}</span>
          </button>
        );
      })}
    </div>
  );
};
