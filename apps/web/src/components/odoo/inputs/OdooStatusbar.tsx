'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooStatusbarStage {
  value: string;
  label: string;
  fold?: boolean;
}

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
              'odoo-stage text-xs font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:z-10',
              isActive && 'odoo-stage-active',
              isDone && 'odoo-stage-done',
              isUpcoming && 'odoo-stage-todo',
              readOnly && 'cursor-default opacity-80',
            )}
          >
            <span>{stage.label}</span>
          </button>
        );
      })}
    </div>
  );
};
