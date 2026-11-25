'use client';

import Link from 'next/link';
import { type ComponentType, type ReactNode, useState } from 'react';
import { cn } from '@/lib/utils';
import { OdooRibbon, type OdooRibbonVariant } from './OdooRibbon';

export interface SheetStage {
  id: string;
  label: string;
}

export interface OdooRibbonConfig {
  text: string;
  variant?: OdooRibbonVariant;
}

export interface SmartButton {
  id: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  value: string | number;
  label: string;
  onClick?: () => void;
  href?: string;
}

export interface SheetTab {
  id: string;
  label: string;
  content: ReactNode;
  badge?: string | number;
}

export interface OdooSheetProps {
  stages?: SheetStage[];
  activeStageId?: string;
  onStageChange?: (id: string) => void;
  statusBadge?: ReactNode;
  headerActions?: ReactNode;
  ribbon?: OdooRibbonConfig;
  smartButtons?: SmartButton[];
  smartButtonsLayout?: 'compact' | 'grid';
  stats?: ReactNode;
  tabs?: SheetTab[];
  defaultTab?: string;
  children?: ReactNode;
  className?: string;
}

export function OdooSheet({
  stages = [],
  activeStageId,
  onStageChange,
  statusBadge,
  headerActions,
  ribbon,
  smartButtons = [],
  smartButtonsLayout = 'compact',
  stats,
  tabs = [],
  defaultTab,
  children,
  className,
}: OdooSheetProps) {
  const [activeTab, setActiveTab] = useState<string>(
    defaultTab || (tabs.length > 0 ? tabs[0]!.id : ''),
  );

  return (
    <div
      data-sheet
      className={cn(
        'relative flex flex-col rounded-xl border border-border bg-card p-6 shadow-xs transition-shadow',
        className,
      )}
    >
      {/* 0. Corner Ribbon if present */}
      {ribbon && <OdooRibbon text={ribbon.text} variant={ribbon.variant} />}

      {/* 1. Header Ribbon (Statusbar Chevrons or StatusBadge on Left, Header Actions on Right in RTL) */}
      {(stages.length > 0 || statusBadge || headerActions) && (
        <div className="-mx-6 -mt-6 mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/20 px-6 py-2.5">
          {/* Header Action Buttons on Start (Right in RTL) */}
          <div className="flex items-center gap-2">
            {headerActions}
          </div>

          {/* Sequential Statusbar Chevrons or StatusBadge on End (Left in RTL) */}
          {(statusBadge || stages.length > 0) && (
            <div className="flex items-center gap-2 ms-auto">
              {statusBadge}
              {stages.length > 0 && (
                <div role="group" aria-label="مراحل الإجراء" className="odoo-statusbar">
                  {stages.map((stage, idx) => {
                    const isActive = stage.id === activeStageId;
                    const activeIdx = stages.findIndex((s) => s.id === activeStageId);
                    const isDone = activeIdx > -1 && idx < activeIdx;

                    return (
                      <button
                        key={stage.id}
                        type="button"
                        aria-label={stage.label}
                        aria-current={isActive ? 'step' : undefined}
                        onClick={() => onStageChange?.(stage.id)}
                        className={cn(
                          'odoo-stage text-xs font-semibold',
                          isActive && 'odoo-stage-active',
                          isDone && 'odoo-stage-done',
                          !isActive && !isDone && 'odoo-stage-todo',
                        )}
                      >
                        {isActive && (
                          <span className="size-1.5 rounded-full bg-white shrink-0" aria-hidden="true" />
                        )}
                        <span>{stage.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. Top Smart Stat Buttons Bar */}
      {(smartButtons.length > 0 || stats) && (
        <div
          className={cn(
            'mb-6 border-b border-border/60 pb-4',
            smartButtonsLayout === 'grid'
              ? 'grid grid-cols-1 sm:grid-cols-3 gap-3'
              : 'flex flex-wrap items-center justify-end gap-2',
          )}
        >
          {smartButtonsLayout !== 'grid' && stats}
          {smartButtons.map((btn) => {
            const Icon = btn.icon;
            const content = (
              <>
                <div
                  className={cn(
                    'flex shrink-0 items-center justify-center',
                    smartButtonsLayout === 'grid'
                      ? 'size-9 rounded-xl bg-muted/70 text-primary'
                      : 'text-primary',
                  )}
                >
                  <Icon aria-hidden="true" className="size-5 shrink-0" />
                </div>
                <div className="flex flex-col text-start leading-tight min-w-0">
                  <span className="font-bold text-sm tabular-nums text-foreground truncate">
                    {btn.value}
                  </span>
                  <span className="text-[11px] text-muted-foreground truncate">{btn.label}</span>
                </div>
              </>
            );

            const containerClasses = cn(
              'inline-flex items-center gap-3 rounded-xl border border-border bg-card shadow-2xs transition-colors hover:bg-muted/40 hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              smartButtonsLayout === 'grid' ? 'w-full px-3.5 py-2.5' : 'rounded-lg px-3 py-1.5 gap-2.5',
            );

            return btn.href ? (
              <Link
                key={btn.id}
                href={btn.href}
                className={containerClasses}
                aria-label={`${btn.value} ${btn.label}`}
              >
                {content}
              </Link>
            ) : (
              <button
                key={btn.id}
                type="button"
                onClick={btn.onClick}
                className={containerClasses}
                aria-label={`${btn.value} ${btn.label}`}
              >
                {content}
              </button>
            );
          })}
          {smartButtonsLayout === 'grid' && stats}
        </div>
      )}

      {/* 3. Primary Sheet Content */}
      {children && <div className="space-y-4">{children}</div>}

      {/* 4. Notebook Tabs */}
      {tabs.length > 0 && (
        <div className="mt-6">
          <div
            role="tablist"
            aria-label="أقسام الاستمارة"
            className="flex items-center gap-6 border-b border-border"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={selected}
                  aria-controls={`tabpanel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'relative -mb-px flex items-center gap-2 pb-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-t-sm',
                    selected
                      ? 'border-b-2 border-primary text-primary font-semibold'
                      : 'border-b-2 border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Tab Panel */}
          {tabs.map((tab) => {
            if (tab.id !== activeTab) return null;
            return (
              <div
                key={tab.id}
                role="tabpanel"
                id={`tabpanel-${tab.id}`}
                aria-labelledby={`tab-${tab.id}`}
                className="pt-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
              >
                {tab.content}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
