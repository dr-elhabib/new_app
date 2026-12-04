'use client';

import React, { useMemo, useState } from 'react';
import { BarChart3, ChevronLeft, ChevronRight, ClipboardList, GraduationCap, Layers, Search, Stethoscope } from 'lucide-react';
import type { CardPart, CaseworkSummaryPartData, PastSchoolingPartData, StudentGradesData, TermResultsPartData } from '@oriachad/shared';
import { formatAverageAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';
import { CardSection } from './CardSection';

export interface RenderedCardPart {
  part: CardPart;
  title: string;
  content: React.ReactNode;
}

const PART_ICON: Record<string, React.ReactNode> = {
  CASEWORK_SUMMARY: <ClipboardList className="size-3.5" aria-hidden="true" />,
  GRADES: <GraduationCap className="size-3.5" aria-hidden="true" />,
  PAST_SCHOOLING: <Stethoscope className="size-3.5" aria-hidden="true" />,
  TERM_RESULTS: <BarChart3 className="size-3.5" aria-hidden="true" />,
};

function partMetricBadge(part: CardPart): string | null {
  if (!part.data || typeof part.data !== 'object') return null;
  if (part.key === 'TERM_RESULTS') {
    const rows = (part.data as TermResultsPartData).rows ?? [];
    const latest = rows[rows.length - 1];
    return latest?.average !== null && latest?.average !== undefined ? formatAverageAr(latest.average) : null;
  }
  if (part.key === 'GRADES') {
    const d = part.data as Partial<StudentGradesData> & { overallAverage?: number | null };
    const val = d.generalAverage ?? d.overallAverage;
    return val !== null && val !== undefined ? formatAverageAr(val) : null;
  }
  if (part.key === 'PAST_SCHOOLING') {
    const d = part.data as PastSchoolingPartData;
    return typeof d.diagnosisCount === 'number' ? String(d.diagnosisCount) : null;
  }
  if (part.key === 'CASEWORK_SUMMARY') {
    const d = part.data as CaseworkSummaryPartData;
    return String((d.interviewsTotal ?? 0) + (d.followUpsTotal ?? 0));
  }
  return null;
}

/** 2-column workspace for card parts: searchable sidebar navigator + focused or stacked parts view. */
export function CardPartsWorkspace({ items }: { items: RenderedCardPart[] }) {
  const [mode, setMode] = useState<'all' | 'focused'>('all');
  const [activeKey, setActiveKey] = useState<string>(items[0]?.part.key ?? '');
  const [query, setQuery] = useState('');

  const normalized = query.trim();
  const filtered = useMemo(
    () => (normalized ? items.filter((it) => it.title.includes(normalized)) : items),
    [items, normalized],
  );

  const activeIndex = Math.max(0, filtered.findIndex((it) => it.part.key === activeKey));
  const activeItem = filtered[activeIndex] ?? filtered[0] ?? null;

  return (
    <div className="grid gap-5 lg:grid-cols-12 items-start">
      {/* Sidebar navigator (Right in RTL) */}
      <aside className="lg:col-span-4 xl:col-span-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs space-y-3 print:hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <Layers className="size-4 text-slate-500" aria-hidden="true" />
            <span>أقسام وتحليلات البطاقة</span>
          </div>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 tabular-nums">
            {items.length} قسمًا
          </span>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`ابحث في التحليلات (${items.length})…`}
            aria-label="ابحث في التحليلات"
            className="h-8 w-full rounded-xl border border-slate-200 bg-slate-50/50 pe-8 ps-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-400/20"
          />
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200/80 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setMode('focused')}
            className={cn(
              'rounded-lg py-1 text-xs font-semibold transition-colors',
              mode === 'focused' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800',
            )}
          >
            عرض مركّز
          </button>
          <button
            type="button"
            onClick={() => setMode('all')}
            className={cn(
              'rounded-lg py-1 text-xs font-semibold transition-colors',
              mode === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800',
            )}
          >
            عرض الكل
          </button>
        </div>

        <ul role="tablist" aria-label="أقسام البطاقة" className="space-y-1">
          {filtered.map((it) => {
            const selected = mode === 'focused' && activeItem?.part.key === it.part.key;
            const badge = partMetricBadge(it.part);
            return (
              <li key={`${it.part.key}-${it.part.order}`} role="presentation">
                <button
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveKey(it.part.key);
                    setMode('focused');
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-xs font-semibold transition-colors',
                    selected
                      ? 'bg-[#1E293B] text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-slate-100',
                  )}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className={cn('shrink-0', selected ? 'text-white/90' : 'text-slate-400')}>
                      {PART_ICON[it.part.key] ?? <Layers className="size-3.5" aria-hidden="true" />}
                    </span>
                    <span className="truncate">{it.title}</span>
                  </span>
                  {badge !== null && (
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums',
                        selected ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600',
                      )}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* Main Content Area */}
      <div className="lg:col-span-8 xl:col-span-9 space-y-5 min-w-0">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            لا توجد أقسام مطابقة لبحثك.
          </div>
        ) : mode === 'focused' && activeItem ? (
          <>
            <CardSection key={`${activeItem.part.key}-${activeItem.part.order}`} title={activeItem.title} collapsible={false}>
              {activeItem.content}
            </CardSection>

            <div className="flex items-center justify-between gap-3 pt-1 print:hidden">
              <button
                type="button"
                disabled={activeIndex <= 0}
                onClick={() => setActiveKey(filtered[activeIndex - 1]!.part.key)}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <ChevronRight className="size-3.5" aria-hidden="true" />
                <span>{activeIndex > 0 ? filtered[activeIndex - 1]!.title : 'البداية'}</span>
              </button>

              <span className="text-xs font-medium text-slate-500 tabular-nums">
                القسم {activeIndex + 1} من {filtered.length}
              </span>

              <button
                type="button"
                disabled={activeIndex >= filtered.length - 1}
                onClick={() => setActiveKey(filtered[activeIndex + 1]!.part.key)}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <span>{activeIndex < filtered.length - 1 ? filtered[activeIndex + 1]!.title : 'النهاية'}</span>
                <ChevronLeft className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </>
        ) : (
          filtered.map((it) => (
            <CardSection key={`${it.part.key}-${it.part.order}`} title={it.title}>
              {it.content}
            </CardSection>
          ))
        )}
      </div>
    </div>
  );
}
