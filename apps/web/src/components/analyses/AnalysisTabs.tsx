import type { ReactNode } from 'react';
import { ListPage } from '@/components/list-page';
import { cn } from '@/lib/utils';

export interface AnalysisTabItem<K extends string> {
  key: K;
  label: string;
  count?: number;
  icon: ReactNode;
}

export function AnalysisTabs<K extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
  children,
}: {
  tabs: ReadonlyArray<AnalysisTabItem<K>>;
  value: K;
  onChange: (key: K) => void;
  ariaLabel: string;
  children: ReactNode;
}) {
  return (
    <ListPage.Card>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex flex-wrap gap-1 border-b border-slate-100 px-3 pt-2"
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={value === t.key}
            onClick={() => onChange(t.key)}
            className={cn(
              'inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors',
              value === t.key
                ? 'border-[#1E293B] text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800',
            )}
          >
            {t.icon}
            <span>{t.label}</span>
            {t.count !== undefined && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 tabular-nums">
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="p-4">
        {children}
      </div>
    </ListPage.Card>
  );
}
