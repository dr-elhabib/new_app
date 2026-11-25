'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  ListChecks,
  MessagesSquare,
} from 'lucide-react';
import type { FollowUpRow, TimelineEntry } from '@oriachad/shared';
import { formatArabicDate, OUTCOME_AR } from './follow-up-formatters';
import {
  FollowUpInterviewsSection,
  type FollowUpInterviewEntry,
} from './FollowUpInterviewsSection';
import {
  FollowUpMarkTrendSection,
  type TermAveragePoint,
} from './FollowUpMarkTrendSection';

type WorkspaceTab = 'interviews' | 'plan' | 'evaluation';

export interface FollowUpWorkspaceTabsProps {
  row: FollowUpRow | null;
  interviews: FollowUpInterviewEntry[];
  trend: TermAveragePoint[];
  closedEntry?: Extract<TimelineEntry, { kind: 'CLOSED' }>;
  onAddInterview: () => void;
}

export function FollowUpWorkspaceTabs({
  row,
  interviews,
  trend,
  closedEntry,
  onAddInterview,
}: FollowUpWorkspaceTabsProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('interviews');

  const tabs: Array<{
    id: WorkspaceTab;
    label: string;
    badge?: number;
    icon: React.ReactNode;
  }> = [
    {
      id: 'interviews',
      label: 'المقابلات المرتبطة',
      badge: interviews.length,
      icon: <MessagesSquare className="size-3.5" />,
    },
    {
      id: 'plan',
      label: 'خطة المرافقة والإجراءات',
      icon: <ListChecks className="size-3.5" />,
    },
    {
      id: 'evaluation',
      label: 'التقييم والخلاصة',
      icon: <FileText className="size-3.5" />,
    },
  ];

  return (
    <div className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
      {/* Tabs bar */}
      <div
        role="tablist"
        aria-label="أقسام المتابعة"
        className="flex flex-wrap items-center gap-1 border-b border-border/70 bg-muted/20 px-4 pt-2"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-t-lg border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                isActive
                  ? 'border-foreground text-foreground'
                  : 'border-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && (
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-bold text-foreground tabular-nums">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <div className="p-5">
        {activeTab === 'interviews' && (
          <FollowUpInterviewsSection
            interviews={interviews}
            followUpKind={row?.kind}
            canAddInterview={row?.status === 'OPEN'}
            onAddInterview={onAddInterview}
          />
        )}

        {activeTab === 'plan' && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-5 text-center space-y-1.5">
              <p className="font-semibold text-foreground">
                خطة المرافقة والإجراءات التربوية
              </p>
              <p className="text-muted-foreground">
                يتم توثيق الإجراءات والسندات المعتمدة ضمن كل مقابلة مرتبطة بهذه المتابعة.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'evaluation' && (
          <div className="space-y-4">
            <FollowUpMarkTrendSection points={trend} />

            {closedEntry ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="size-4" />
                    <span>
                      ملخص الإغلاق ({OUTCOME_AR[closedEntry.status] ?? closedEntry.status})
                    </span>
                  </span>
                  <span className="text-[11px] text-emerald-700">
                    {formatArabicDate(closedEntry.date)}
                  </span>
                </div>
                <p className="text-xs text-emerald-950 leading-relaxed">
                  {closedEntry.summary}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-border/70 bg-muted/20 p-4 text-xs text-muted-foreground">
                المتابعة لا تزال مفتوحة — سيظهر ملخص التقييم النهائي هنا عند إغلاق المتابعة.
              </div>
            )}

            {row?.resourceUrl && (
              <a
                href={row.resourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                <ExternalLink className="size-3.5" />
                <span>المرجع الخارجي</span>
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
