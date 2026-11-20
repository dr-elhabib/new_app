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
      valueClass: 'text-slate-900',
      iconWrap: 'bg-slate-100 text-slate-600',
    },
    {
      id: 'active',
      label: 'التلاميذ النشطون',
      value: activeCount ?? '—',
      icon: <UserCheck className="size-5" aria-hidden="true" />,
      valueClass: active === 'active' ? 'text-primary' : 'text-slate-900',
      iconWrap:
        active === 'active'
          ? 'bg-white text-primary shadow-2xs'
          : 'bg-emerald-50 text-emerald-700',
    },
    {
      id: 'new',
      label: 'التلاميذ الجدد',
      value: newcomers,
      icon: <UserPlus className="size-5" aria-hidden="true" />,
      valueClass: 'text-slate-900',
      iconWrap: 'bg-blue-50 text-blue-600',
    },
    {
      id: 'classes',
      label: 'الأقسام المسجلة',
      value: classes.length,
      icon: <GraduationCap className="size-5" aria-hidden="true" />,
      valueClass: 'text-slate-900',
      iconWrap: 'bg-slate-100 text-slate-600',
    },
  ];

  return (
    <div aria-label="ملخص التلاميذ وفلاتر سريعة" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {kpis.map((kpi) => {
        const isActive = active === kpi.id;
        return (
          <button
            key={kpi.id}
            type="button"
            data-kpi={kpi.id}
            aria-pressed={isActive}
            onClick={() => onSelect?.(kpi.id)}
            className={cn(
              'group flex h-[82px] items-center justify-between rounded-xl border bg-card p-3 sm:p-4 text-start transition-colors shadow-soft',
              isActive
                ? 'border-[1.5px] border-primary bg-[#EBF2FA] ring-1 ring-primary/20'
                : 'border-border hover:border-slate-300',
            )}
          >
            <div className="flex h-full flex-col justify-between">
              <span
                className={cn(
                  'text-xs font-semibold',
                  isActive ? 'text-primary font-bold' : 'text-slate-600',
                )}
              >
                {kpi.label}
              </span>
              <span className={cn('text-2xl font-bold leading-none tabular-nums', kpi.valueClass)}>
                {kpi.value}
              </span>
            </div>
            <span
              className={cn(
                'hidden sm:flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors',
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
