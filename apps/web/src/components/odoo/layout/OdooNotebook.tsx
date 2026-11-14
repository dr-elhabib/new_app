'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooNotebookTab {
  id: string;
  label: string;
  content: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface OdooNotebookProps {
  tabs: OdooNotebookTab[];
  defaultTab?: string;
  onChange?: (tabId: string) => void;
  className?: string;
}

export function OdooNotebook({
  tabs,
  defaultTab,
  onChange,
  className,
}: OdooNotebookProps) {
  const initialTab = defaultTab ?? tabs.find((t) => !t.disabled)?.id ?? tabs[0]?.id ?? '';
  const [activeTab, setActiveTab] = React.useState<string>(initialTab);

  const handleTabClick = (tabId: string, disabled?: boolean) => {
    if (disabled) return;
    setActiveTab(tabId);
    onChange?.(tabId);
  };

  const currentTab = tabs.find((t) => t.id === activeTab) ?? tabs[0];

  return (
    <div className={cn('w-full', className)}>
      <div
        role="tablist"
        aria-orientation="horizontal"
        className="flex border-b border-border space-x-1 rtl:space-x-reverse overflow-x-auto"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              id={`odoo-tab-${tab.id}`}
              aria-controls={`odoo-tabpanel-${tab.id}`}
              aria-selected={isActive}
              disabled={tab.disabled}
              onClick={() => handleTabClick(tab.id, tab.disabled)}
              className={cn(
                'relative py-2 px-4 text-sm font-medium transition-colors border-b-2 -mb-px flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:z-10',
                isActive
                  ? 'border-primary text-primary font-semibold'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border/60',
                tab.disabled && 'opacity-40 cursor-not-allowed hover:text-muted-foreground hover:border-transparent'
              )}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge !== null && (
                <span
                  className={cn(
                    'ms-1 px-1.5 py-0.2 rounded-full text-xs font-mono font-semibold',
                    isActive
                      ? 'bg-primary/10 text-primary'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`odoo-tabpanel-${currentTab?.id}`}
        aria-labelledby={`odoo-tab-${currentTab?.id}`}
        className="pt-4 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-lg"
      >
        {currentTab?.content}
      </div>
    </div>
  );
}
