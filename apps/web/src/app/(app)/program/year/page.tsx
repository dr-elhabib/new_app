'use client';

import { useMemo, useState } from 'react';
import type { ProgramItemView, TermType } from '@oriachad/shared';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { BuildProgramModal } from './components/BuildProgramModal';
import { ProgramItemQuickModal } from './components/ProgramItemQuickModal';
import { useYearProgram } from './components/useYearProgram';
import { YearListView } from './components/YearListView';
import { YearProgramHeader } from './components/YearProgramHeader';
import { type KpiFilterKey, YearProgramKpis } from './components/YearProgramKpis';
import { YearProgramToolbar } from './components/YearProgramToolbar';
import { YearTimelineView } from './components/YearTimelineView';
import {
  buildTimelineWeeks,
  computeProgramKpis,
  filterAndSortProgramItems,
  groupTimelineMonths,
  groupTimelineTerms,
} from './components/year-program-helpers';

export default function YearProgramPage() {
  const [view, setView] = useState<'timeline' | 'list'>('timeline');
  const [categoryCode, setCategoryCode] = useState('');
  const [kpiFilter, setKpiFilter] = useState<KpiFilterKey>('all');
  const [search, setSearch] = useState('');
  const [groupByTerm, setGroupByTerm] = useState(false);
  const [collapsedTerms, setCollapsedTerms] = useState<Set<TermType>>(() => new Set());
  const [selectedItem, setSelectedItem] = useState<ProgramItemView | null>(null);
  const [buildModalOpen, setBuildModalOpen] = useState(false);
  const [confirmRemoveItem, setConfirmRemoveItem] = useState<ProgramItemView | null>(null);

  const toggleTerm = (term: TermType) => {
    setCollapsedTerms((prev) => {
      const next = new Set(prev);
      if (next.has(term)) next.delete(term);
      else next.add(term);
      return next;
    });
  };

  const { year, terms, holidays, items, loading, error, msg, clearMsg, reload, build, patch, remove } =
    useYearProgram(search);

  const weeks = useMemo(() => buildTimelineWeeks(year, holidays), [year, holidays]);
  const months = useMemo(() => groupTimelineMonths(weeks), [weeks]);
  const timelineTerms = useMemo(() => groupTimelineTerms(months, terms), [months, terms]);
  const kpis = useMemo(() => computeProgramKpis(items), [items]);
  const existingStatusByCardId = useMemo(() => {
    const map = new Map<number, ProgramItemView['status']>();
    for (const item of items) {
      if (item.technicalCardId !== null) map.set(item.technicalCardId, item.status);
    }
    return map;
  }, [items]);
  const visibleItems = useMemo(
    () => filterAndSortProgramItems(items, { categoryCode, kpiFilter, groupByTerm, terms }),
    [items, categoryCode, kpiFilter, groupByTerm, terms],
  );

  return (
    <div className="space-y-4">
      <YearProgramHeader year={year} onBuild={() => setBuildModalOpen(true)} />

      {msg && (
        <div
          role="alert"
          className={`px-4 py-3 rounded-xl text-xs font-medium border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-destructive/10 text-destructive border-destructive/20'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={clearMsg} aria-label="إغلاق التنبيه" className="font-bold">
            ×
          </button>
        </div>
      )}

      <YearProgramKpis kpis={kpis} activeFilter={kpiFilter} onSelectFilter={setKpiFilter} />

      <YearProgramToolbar
        search={search}
        onSearchChange={setSearch}
        categoryCode={categoryCode}
        onCategoryChange={setCategoryCode}
        groupByTerm={groupByTerm}
        onToggleGroupByTerm={() => setGroupByTerm((prev) => !prev)}
        view={view}
        onViewChange={setView}
      />

      {loading && items.length === 0 ? (
        <div className="p-12 text-center text-sm text-muted-foreground border rounded-xl bg-card">
          جاري تحميل البرنامج السنوي…
        </div>
      ) : error && items.length === 0 ? (
        <div
          role="alert"
          className="p-8 text-center text-sm text-destructive border border-destructive/20 bg-destructive/10 rounded-xl space-y-3"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void reload()}
            className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="p-12 text-center text-sm text-muted-foreground border border-dashed rounded-xl bg-card">
          البرنامج فارغ. اضغط «بناء من البطاقات» لوضع بطاقاتك على السنة.
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="p-12 text-center text-sm text-muted-foreground border border-dashed rounded-xl bg-card">
          لا توجد مهام مطابقة لمعايير البحث والتصفية.
        </div>
      ) : view === 'timeline' ? (
        <YearTimelineView
          items={visibleItems}
          year={year}
          weeks={weeks}
          months={months}
          terms={timelineTerms}
          schoolTerms={terms}
          groupByTerm={groupByTerm}
          collapsedTerms={collapsedTerms}
          onToggleTerm={toggleTerm}
          onPatch={patch}
          onSelectItem={setSelectedItem}
        />
      ) : (
        <YearListView
          items={visibleItems}
          terms={terms}
          groupByTerm={groupByTerm}
          collapsedTerms={collapsedTerms}
          onToggleTerm={toggleTerm}
          onSelectItem={setSelectedItem}
          onRemoveItem={setConfirmRemoveItem}
        />
      )}

      <ProgramItemQuickModal
        open={selectedItem !== null}
        onClose={() => setSelectedItem(null)}
        item={selectedItem}
        onSave={patch}
        onRemove={setConfirmRemoveItem}
      />

      <OdooConfirmDialog
        open={confirmRemoveItem !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmRemoveItem(null);
        }}
        variant="danger"
        title="إزالة النشاط من البرنامج السنوي"
        description={
          confirmRemoveItem?.status === 'IN_PROGRESS'
            ? `سيتم حذف «${confirmRemoveItem.titleAr}» من البرنامج السنوي مع تقدّم خطواته وحصصه في البرنامج الأسبوعي. هل تريد المتابعة؟`
            : `هل تريد إزالة «${confirmRemoveItem?.titleAr ?? ''}» من البرنامج السنوي؟`
        }
        confirmLabel="نعم، إزالة"
        onConfirm={async () => {
          if (!confirmRemoveItem) return;
          await remove(confirmRemoveItem.id);
          setConfirmRemoveItem(null);
        }}
      />

      <BuildProgramModal
        open={buildModalOpen}
        onClose={() => setBuildModalOpen(false)}
        existingStatusByCardId={existingStatusByCardId}
        onBuild={(cardIds, removeCardIds) => build(cardIds, removeCardIds)}
      />
    </div>
  );
}
