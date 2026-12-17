'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Archive, GitBranch, Pencil, RotateCcw } from 'lucide-react';
import type { DiagnosisView } from '@oriachad/shared';
import {
  ListPage,
  type ListPageColumn,
  type QuickFilterOption,
  type SortOption,
} from '@/components/list-page';

const PAGE_SIZE = 20;

const ANALYSIS_FILTERS: QuickFilterOption[] = [
  { id: 'ALL', label: 'الكل' },
  { id: 'PAST_SCHOOLING', label: 'الماضي الدراسي' },
  { id: 'TERM_ANALYSIS', label: 'تحليل نتائج الفصل' },
  { id: 'STREAM_FIT', label: 'التوجيه المسبق' },
  { id: 'PROGRESSIVE_ORIENTATION', label: 'التوجيه التدريجي' },
  { id: 'EDUCATIONAL_ORGANIZATION', label: 'التنظيم التربوي' },
];

const SORT_OPTIONS: readonly SortOption[] = [
  { value: 'titleAr:asc', label: 'التشخيص (أ - ي)' },
  { value: 'titleAr:desc', label: 'التشخيص (ي - أ)' },
  { value: 'version:desc', label: 'الأحدث إصداراً' },
];

export interface DiagnosisCatalogueTabProps {
  diagnoses: DiagnosisView[];
  loading: boolean;
  error: string | null;
  search: string;
  onSearchChange: (value: string) => void;
  analysisFilter: string;
  onAnalysisFilterChange: (value: string) => void;
  onClearFilters: () => void;
  currentView: 'list' | 'kanban';
  onViewChange: (view: 'list' | 'kanban') => void;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  onSort: (col: string, dir: 'asc' | 'desc') => void;
  onCreate: () => void;
  onEdit: (diag: DiagnosisView) => void;
  onArchive: (id: number) => void;
}

function getTotalResourcesCount(diag: DiagnosisView): number {
  return (
    (diag.supportStudents?.length ?? 0) +
    (diag.supportCounselors?.length ?? 0) +
    (diag.requiredProcedures?.length ?? 0) +
    (diag.directionSheds?.length ?? 0)
  );
}

/**
 * Official diagnoses catalogue inside ListPageCard using ListPage.Toolbar,
 * ListPage.Table, ListPage.Kanban, ListPage.RowActions, and ListPage.Pagination.
 */
export function DiagnosisCatalogueTab({
  diagnoses,
  loading,
  error,
  search,
  onSearchChange,
  analysisFilter,
  onAnalysisFilterChange,
  onClearFilters,
  currentView,
  onViewChange,
  sortBy,
  sortOrder,
  onSort,
  onCreate,
  onEdit,
  onArchive,
}: DiagnosisCatalogueTabProps) {
  const [page, setPage] = useState(1);

  const hasActiveFilters = Boolean(search.trim()) || analysisFilter !== 'ALL';

  const safePage = Math.min(
    page,
    Math.max(1, Math.ceil(diagnoses.length / PAGE_SIZE)),
  );

  const pagedDiagnoses = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return diagnoses.slice(start, start + PAGE_SIZE);
  }, [diagnoses, safePage]);

  const columns: ListPageColumn<DiagnosisView>[] = [
    {
      key: 'titleAr',
      label: 'التشخيص',
      sortable: true,
      render: (d) => (
        <div className="max-w-lg">
          <span className="font-semibold text-slate-900 block">{d.titleAr}</span>
          {d.descriptionAr && (
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {d.descriptionAr}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'resources',
      label: 'الموارد الملحقة',
      headerClassName: 'text-center',
      cellClassName: 'text-center whitespace-nowrap',
      render: (d) => {
        const total = getTotalResourcesCount(d);
        return total > 0 ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium tabular-nums">
            {total} مورد
          </span>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        );
      },
    },
    {
      key: 'version',
      label: 'الإصدار',
      sortable: true,
      headerClassName: 'text-center',
      cellClassName: 'text-center whitespace-nowrap',
      render: (d) => (
        <span className="font-mono text-xs tabular-nums text-slate-500">
          v{d.version}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      headerClassName: 'text-center w-36',
      cellClassName: 'text-center whitespace-nowrap',
      render: (d) => (
        <ListPage.RowActions
          primary={{
            label: 'تعديل',
            icon: <Pencil className="size-3 text-slate-400" />,
            onClick: () => onEdit(d),
          }}
          menuItems={[
            {
              label: 'شروط الاقتراح',
              href: `/admin/diagnoses/${d.id}/rules`,
              icon: <GitBranch className="size-3.5 text-slate-400" />,
            },
            {
              label: 'أرشفة',
              variant: 'danger',
              icon: <Archive className="size-3.5" />,
              onClick: () => onArchive(d.id),
            },
          ]}
        />
      ),
    },
  ];

  const emptyAction = hasActiveFilters ? (
    <button
      type="button"
      onClick={onClearFilters}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
    >
      <RotateCcw className="size-3.5" aria-hidden="true" />
      مسح الفلاتر
    </button>
  ) : (
    <button
      type="button"
      onClick={onCreate}
      className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
    >
      + تشخيص رسمي جديد
    </button>
  );

  return (
    <>
      <ListPage.Toolbar
        search={search}
        onSearchChange={(val) => {
          setPage(1);
          onSearchChange(val);
        }}
        searchPlaceholder="بحث في التشخيصات أو الوصف..."
        quickFilters={ANALYSIS_FILTERS}
        activeQuickFilter={analysisFilter}
        onQuickFilterChange={(id) => {
          setPage(1);
          onAnalysisFilterChange(id);
        }}
        sortOptions={SORT_OPTIONS}
        sortValue={`${sortBy}:${sortOrder}`}
        onSortChange={(val) => {
          const [col, dir] = val.split(':');
          if (col && (dir === 'asc' || dir === 'desc')) {
            onSort(col, dir);
          }
        }}
        viewMode={currentView}
        onViewModeChange={(v) => onViewChange(v as 'list' | 'kanban')}
        availableViews={['list', 'kanban']}
      />

      {currentView === 'kanban' ? (
        <ListPage.Kanban
          items={pagedDiagnoses}
          getItemKey={(d) => d.id}
          loading={loading}
          error={error}
          loadingMessage="جاري تحميل الدليل الرسمي…"
          emptyMessage={
            hasActiveFilters
              ? 'لا توجد نتائج تطابق معايير البحث.'
              : 'لا توجد تشخيصات مسجلة حالياً.'
          }
          emptyDescription={
            hasActiveFilters
              ? 'حاول تعديل عبارة البحث.'
              : 'يمكنك البدء بإنشاء تشخيص رسمي جديد للدليل.'
          }
          emptyAction={emptyAction}
          renderCard={(diag) => {
            const totalResources = getTotalResourcesCount(diag);
            return (
              <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3.5 hover:border-slate-300 transition-colors flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(diag)}
                      className="text-sm font-bold text-slate-900 leading-snug text-start hover:text-primary transition-colors block"
                    >
                      {diag.titleAr}
                    </button>
                    <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                      v{diag.version}
                    </span>
                  </div>
                  {diag.descriptionAr && (
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {diag.descriptionAr}
                    </p>
                  )}
                </div>

                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                    <span className="bg-slate-100 px-2 py-0.5 rounded-md tabular-nums">
                      {totalResources} مورد ملحق
                    </span>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <Link
                      href={`/admin/diagnoses/${diag.id}/rules`}
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-medium"
                    >
                      <GitBranch className="size-3.5" aria-hidden="true" />
                      شروط الاقتراح
                    </Link>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEdit(diag)}
                        className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        <Pencil className="size-3" aria-hidden="true" />
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={() => onArchive(diag.id)}
                        className="inline-flex h-7 items-center justify-center gap-1 rounded-md text-xs font-medium text-red-600 hover:bg-red-50 px-2 transition-colors"
                      >
                        <Archive className="size-3" aria-hidden="true" />
                        أرشفة
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          }}
        />
      ) : (
        <ListPage.Table
          columns={columns}
          items={pagedDiagnoses}
          getRowKey={(d) => d.id}
          loading={loading}
          error={error}
          loadingMessage="جاري تحميل الدليل الرسمي…"
          emptyMessage={
            hasActiveFilters
              ? 'لا توجد نتائج تطابق معايير البحث.'
              : 'لا توجد تشخيصات مسجلة حالياً.'
          }
          emptyDescription={
            hasActiveFilters
              ? 'حاول تعديل عبارة البحث.'
              : 'يمكنك البدء بإنشاء تشخيص رسمي جديد للدليل.'
          }
          emptyAction={emptyAction}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={onSort}
          onRowClick={onEdit}
        />
      )}

      <ListPage.Pagination
        page={safePage}
        limit={PAGE_SIZE}
        total={diagnoses.length}
        onPageChange={setPage}
        showSinglePage
      />
    </>
  );
}
