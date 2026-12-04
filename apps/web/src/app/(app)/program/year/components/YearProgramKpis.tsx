'use client';

import { AlertCircle, Calendar, CheckCircle2, Loader2 } from 'lucide-react';
import type { ProgramKpis } from './year-program-helpers';

export type KpiFilterKey = 'all' | 'overdue' | 'inProgress' | 'done';

export interface YearProgramKpisProps {
  kpis: ProgramKpis;
  activeFilter: KpiFilterKey;
  onSelectFilter: (key: KpiFilterKey) => void;
}

export function YearProgramKpis({ kpis, activeFilter, onSelectFilter }: YearProgramKpisProps) {
  const cards: Array<{
    key: KpiFilterKey;
    label: string;
    value: number;
    valueClass: string;
    iconBoxClass: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'all',
      label: 'إجمالي أنشطة البرنامج',
      value: kpis.total,
      valueClass: 'text-foreground',
      iconBoxClass: 'bg-slate-100 text-slate-600',
      icon: <Calendar className="h-5 w-5" aria-hidden />,
    },
    {
      key: 'overdue',
      label: 'متأخرة / بحاجة متابعة',
      value: kpis.overdue,
      valueClass: 'text-rose-600',
      iconBoxClass: 'bg-rose-50 text-rose-500',
      icon: <AlertCircle className="h-5 w-5" aria-hidden />,
    },
    {
      key: 'inProgress',
      label: 'قيد التنفيذ حالياً',
      value: kpis.inProgress,
      valueClass: 'text-blue-600',
      iconBoxClass: 'bg-blue-50 text-blue-500',
      icon: <Loader2 className="h-5 w-5" aria-hidden />,
    },
    {
      key: 'done',
      label: 'أنشطة مكتملة',
      value: kpis.done,
      valueClass: 'text-emerald-600',
      iconBoxClass: 'bg-emerald-50 text-emerald-500',
      icon: <CheckCircle2 className="h-5 w-5" aria-hidden />,
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((c) => {
        const isActive = activeFilter === c.key;
        return (
          <button
            key={c.key}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectFilter(isActive && c.key !== 'all' ? 'all' : c.key)}
            className={`flex items-center justify-between rounded-xl border bg-card px-4 py-3.5 text-start transition-colors shadow-2xs hover:border-slate-300 ${
              isActive ? 'border-slate-900 ring-1 ring-slate-900/15' : 'border-border'
            }`}
          >
            <div>
              <div className="text-xs font-medium text-muted-foreground">{c.label}</div>
              <div className={`text-2xl font-bold tabular-nums mt-1 ${c.valueClass}`}>
                {c.value}
              </div>
            </div>
            <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${c.iconBoxClass}`}>
              {c.icon}
            </div>
          </button>
        );
      })}
    </div>
  );
}
