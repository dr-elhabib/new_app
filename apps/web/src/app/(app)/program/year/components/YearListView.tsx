'use client';

import { Fragment } from 'react';
import Link from 'next/link';
import { studioUrl } from '@/lib/studio-url';
import { ChevronDown, ChevronLeft, FileText, Printer, SlidersHorizontal, Trash2 } from 'lucide-react';
import type { ProgramItemView, SchoolTermView, TermType } from '@oriachad/shared';
import { ListPage, type RowActionMenuItem } from '@/components/list-page';
import {
  type BarTone,
  CATEGORY_BADGE_STYLES,
  getBarTone,
  groupItemsByTerm,
  itemProgressPct,
  MONTHS_AR,
  resolveTermForDate,
  TERM_LABELS,
} from './year-program-helpers';

const STATUS_BADGE_STYLES: Record<BarTone, { pill: string; dot: string; label: string }> = {
  done: {
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
    label: 'مكتمل',
  },
  overdue: {
    pill: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
    label: 'متأخر',
  },
  inProgress: {
    pill: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-500',
    label: 'قيد التنفيذ',
  },
  planned: {
    pill: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-400',
    label: 'مبرمج',
  },
};

const PROGRESS_FILL: Record<BarTone, string> = {
  done: 'bg-emerald-500',
  overdue: 'bg-rose-500',
  inProgress: 'bg-blue-600',
  planned: 'bg-slate-400',
};

export interface YearListViewProps {
  items: ProgramItemView[];
  terms: SchoolTermView[];
  groupByTerm: boolean;
  collapsedTerms: Set<TermType>;
  onToggleTerm: (term: TermType) => void;
  onSelectItem: (item: ProgramItemView) => void;
  onRemoveItem?: (item: ProgramItemView) => void;
}

export function YearListView({
  items,
  terms,
  groupByTerm,
  collapsedTerms,
  onToggleTerm,
  onSelectItem,
  onRemoveItem,
}: YearListViewProps) {
  const groups = groupByTerm
    ? groupItemsByTerm(items, terms)
    : [{ term: 'ALL' as const, label: '', items }];

  return (
    <div className="rounded-xl border border-border bg-card shadow-2xs overflow-x-auto">
      <table className="w-full text-sm border-collapse min-w-[760px]">
        <thead className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground">
          <tr>
            <th className="px-4 py-3 text-start">النشاط / البطاقة</th>
            <th className="px-3 py-3 text-center">الفئة</th>
            <th className="px-3 py-3 text-center">الفترة المبرمجة</th>
            <th className="px-4 py-3 text-start">نسبة الإنجاز</th>
            <th className="px-3 py-3 text-center">الحالة</th>
            <th className="px-3 py-3 text-center">الإجراءات</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {groups.map((group) => {
            const isCollapsed = group.term !== 'ALL' && collapsedTerms.has(group.term);
            const visibleItems = isCollapsed ? [] : group.items;

            return (
              <Fragment key={group.term}>
                {groupByTerm && group.term !== 'ALL' && (
                  <tr className="bg-muted/40">
                    <td colSpan={6} className="p-0">
                      <button
                        type="button"
                        aria-expanded={!isCollapsed}
                        onClick={() => onToggleTerm(group.term as TermType)}
                        className="w-full px-4 py-2 flex items-center gap-1.5 text-xs font-bold text-foreground hover:bg-muted/70 text-start transition-colors"
                      >
                        {isCollapsed ? (
                          <ChevronLeft
                            className="h-3.5 w-3.5 text-muted-foreground shrink-0"
                            aria-hidden
                          />
                        ) : (
                          <ChevronDown
                            className="h-3.5 w-3.5 text-muted-foreground shrink-0"
                            aria-hidden
                          />
                        )}
                        <span>{group.label}</span>
                        <span className="text-[11px] font-normal text-muted-foreground tabular-nums">
                          ({group.items.length})
                        </span>
                      </button>
                    </td>
                  </tr>
                )}

                {visibleItems.map((item) => {
                  const pct = itemProgressPct(item);
                  const tone = getBarTone(item);
                  const statusBadge = STATUS_BADGE_STYLES[tone];
                  const termLabel = TERM_LABELS[resolveTermForDate(item.plannedStart, terms)];
                  const monthIdx = Number(item.plannedStart.slice(5, 7)) - 1;
                  const monthLabel = MONTHS_AR[monthIdx] ?? item.plannedStart;
                  const catStyle =
                    (item.categoryCode && CATEGORY_BADGE_STYLES[item.categoryCode]) ||
                    'bg-slate-100 text-slate-700 border-slate-200';

                  return (
                    <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">
                        <Link
                          href={`/program/tasks/${item.id}`}
                          className="font-semibold text-xs text-foreground hover:underline block"
                        >
                          {item.titleAr}
                        </Link>
                        <div className="text-[11px] text-muted-foreground mt-0.5">{termLabel}</div>
                        {item.statusReason && (
                          <div className="text-[11px] text-rose-600 mt-0.5">
                            {item.statusReason}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3 text-center">
                        {item.categoryCode ? (
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-md border text-[10px] font-bold ${catStyle}`}
                          >
                            {item.categoryCode}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>

                      <td
                        className="px-3 py-3 text-center text-xs text-foreground font-medium"
                        title={`${item.plannedStart} → ${item.plannedEnd}`}
                      >
                        {monthLabel}
                      </td>

                      <td className="px-4 py-3 w-48">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-bold tabular-nums text-foreground w-9">
                            {pct}%
                          </span>
                          <div
                            className="flex-1 h-2 bg-muted rounded-full overflow-hidden"
                            aria-label={`${pct}%`}
                          >
                            <div
                              className={`h-full rounded-full transition-[width] duration-200 ${PROGRESS_FILL[tone]}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${statusBadge.pill}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${statusBadge.dot}`}
                            aria-hidden
                          />
                          <span>{statusBadge.label}</span>
                        </span>
                      </td>

                      <td className="px-3 py-3 text-center">
                        <ListPage.RowActions
                          primary={{
                            label: 'عرض',
                            href: `/program/tasks/${item.id}`,
                            icon: <FileText className="size-3.5 text-slate-400" aria-hidden />,
                          }}
                          menuItems={[
                            {
                              label: 'طباعة',
                              href: studioUrl('task-report', `/tasks/${item.id}`, item.titleAr, '/program/year'),
                              target: '_blank',
                              rel: 'noopener noreferrer',
                              icon: <Printer className="size-3.5" aria-hidden />,
                            },
                            {
                              label: 'تعديل',
                              onClick: () => onSelectItem(item),
                              icon: <SlidersHorizontal className="size-3.5" aria-hidden />,
                            },
                            ...(item.status !== 'DONE' && onRemoveItem
                              ? [
                                  {
                                    label: 'إزالة',
                                    onClick: () => onRemoveItem(item),
                                    icon: <Trash2 className="size-3.5" aria-hidden />,
                                    variant: 'danger' as const,
                                  } satisfies RowActionMenuItem,
                                ]
                              : []),
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
