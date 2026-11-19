'use client';

import type { ReactNode } from 'react';
import { GraduationCap, UserCheck, UserPlus, Users } from 'lucide-react';
import type { ClassRow } from '@oriachad/shared';
import { cn } from '@/lib/utils';

export interface StudentKpiStripProps {
  classes: ClassRow[];
  /** Active-student count (null while loading). */
  activeCount: number | null;
  /** Which KPI is currently reflected by the active filters. */
  active?: 'all' | 'active' | null;
  onSelect?: (kpi: 'all' | 'active' | 'new' | 'classes') => void;
}

interface KpiDef {
  id: 'all' | 'active' | 'new' | 'classes';
  label: string;
  value: ReactNode;
  icon: ReactNode;
  valueClass: string;
  iconWrap: string;
}

export function StudentKpiStrip({ classes, activeCount, active, onSelect }: StudentKpiStripProps) {
  const total = classes.reduce((sum, c) => sum + (c.headcount ?? 0), 0);
  const repeaters = classes.reduce((sum, c) => sum + (c.repeaters ?? 0), 0);
  const newcomers = Math.max(0, total - repeaters);

  const kpis: KpiDef[] = [
    {
      id: 'all',
      label: 'إجمالي التلاميذ',
      value: total,
      icon: <Users className="size-5" aria-hidden="true" />,
      valueClass: 'text-foreground',
      iconWrap: 'bg-muted text-primary',
    },
    {
      id: 'active',
      label: 'التلاميذ النشطون',
      value: activeCount ?? '—',
      icon: <UserCheck className="size-5" aria-hidden="true" />,
      valueClass: 'text-success-foreground',
      iconWrap: 'bg-success-bg text-success-foreground',
    },
    {
      id: 'new',
      label: 'التلاميذ الجدد',
      value: newcomers,
      icon: <UserPlus className="size-5" aria-hidden="true" />,
      valueClass: 'text-info',
      iconWrap: 'bg-info-bg text-info-foreground',
    },
    {
      id: 'classes',
      label: 'الأقسام المسجلة',
      value: classes.length,
      icon: <GraduationCap className="size-5" aria-hidden="true" />,
      valueClass: 'text-primary',
      iconWrap: 'bg-muted text-primary',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {kpis.map((kpi) => {
        const isActive = active === kpi.id;
        return (
          <button
            key={kpi.id}
            type="button"
            onClick={() => onSelect?.(kpi.id)}
            className={cn(
              'group flex items-center justify-between rounded-xl border bg-card p-4 text-start shadow-card transition-colors',
              isActive
                ? 'border-primary ring-2 ring-brand-tint'
                : 'border-border hover:border-primary/45',
            )}
          >
            <div>
              <div className="mb-1 text-xs font-semibold text-muted-foreground">{kpi.label}</div>
              <div className={cn('text-xl font-bold tabular-nums sm:text-2xl', kpi.valueClass)}>
                {kpi.value}
              </div>
            </div>
            <span
              className={cn(
                'flex size-10 items-center justify-center rounded-xl transition-colors',
                kpi.iconWrap,
              )}
            >
              {kpi.icon}
            </span>
          </button>
        );
      })}
    </div>
  );
}
