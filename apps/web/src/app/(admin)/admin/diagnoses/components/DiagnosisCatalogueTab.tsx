'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Archive, ChevronDown, Filter, GitBranch, Pencil, RotateCcw } from 'lucide-react';
import type { DiagnosisView } from '@oriachad/shared';
import {
  ListPage,
  type ListPageColumn,
  type ListPageGroup,
  type SortOption,
} from '@/components/list-page';
import { ODOO_COLORS } from '@/components/odoo/inputs/OdooColorPicker';
import type { OdooTag } from '@/components/odoo/widgets';

const PAGE_SIZE = 20;

const SORT_OPTIONS: readonly SortOption[] = [
  { value: 'categoryAr:asc', label: 'الفئة (أ - ي)' },
  { value: 'categoryAr:desc', label: 'الفئة (ي - أ)' },
  { value: 'titleAr:asc', label: 'العنوان (أ - ي)' },
  { value: 'titleAr:desc', label: 'العنوان (ي - أ)' },
  { value: 'version:desc', label: 'الأحدث إصداراً' },
];

export interface DiagnosisCatalogueTabProps {
  diagnoses: DiagnosisView[];
  categories: string[];
  loading: boolean;
  error: string | null;
  search: string;
  onSearchChange: (value: string) => void;
  categoryFilter: string;
  onCategoryFilterChange: (cat: string) => void;
  onClearFilters: () => void;
  currentView: 'list' | 'kanban';
  onViewChange: (view: 'list' | 'kanban') => void;
  groupByCat: boolean;
  onToggleGroupByCat: () => void;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  onSort: (col: string, dir: 'asc' | 'desc') => void;
  categoryColors: Record<string, number>;
  onEditTagColor: (tag: OdooTag) => void;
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

function getCategoryBadgeStyle(colorIndex: number | undefined) {
  if (!colorIndex || colorIndex === 0) return undefined;
  const def = ODOO_COLORS.find((c) => c.index === colorIndex);
  if (!def) return undefined;
  return {
    backgroundColor: `${def.hex}1A`,
    color: def.hex,
    borderColor: `${def.hex}40`,
  };
}

/**
 * Official diagnoses catalogue inside ListPageCard using ListPage.Toolbar,
 * ListPage.Table, ListPage.Kanban, ListPage.RowActions, and ListPage.Pagination.
 */
export function DiagnosisCatalogueTab({
  diagnoses,
  categories,
  loading,
  error,
  search,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
  onClearFilters,
  currentView,
  onViewChange,
  groupByCat,
  onToggleGroupByCat,
  sortBy,
  sortOrder,
  onSort,
  categoryColors,
  onEditTagColor,
  onCreate,
  onEdit,
  onArchive,
}: DiagnosisCatalogueTabProps) {
  const [page, setPage] = useState(1);

  const hasActiveFilters = Boolean(categoryFilter || search.trim());

  const safePage = Math.min(
    page,
    Math.max(1, Math.ceil(diagnoses.length / PAGE_SIZE)),
  );

  const pagedDiagnoses = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return diagnoses.slice(start, start + PAGE_SIZE);
  }, [diagnoses, safePage]);

  const groupedDiagnoses = useMemo<ListPageGroup<DiagnosisView>[] | undefined>(() => {
    if (!groupByCat) return undefined;
    const groups = new Map<string, DiagnosisView[]>();
    for (const d of pagedDiagnoses) {
      const cat = d.categoryAr || 'غير مصنف';
      const list = groups.get(cat) ?? [];
      list.push(d);
      groups.set(cat, list);
    }
    return Array.from(groups.entries()).map(([cat, items]) => ({
      key: cat,
      label: cat,
      badge: String(items.length),
      items,
    }));
  }, [pagedDiagnoses, groupByCat]);

  const categoryFilterSelect = (
    <div className="relative">
      <Filter
        aria-hidden="true"
        className="absolute start-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400 pointer-events-none"
      />
      <select
        value={categoryFilter}
        onChange={(e) => {
          setPage(1);
          onCategoryFilterChange(e.target.value);
        }}
        aria-label="تصفية حسب الفئة"
        className="appearance-none h-9 rounded-xl border border-slate-200 bg-white ps-8 pe-8 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-2xs focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 transition-colors"
      >
        <option value="">جميع الفئات</option>
        {categories.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="absolute end-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400 pointer-events-none"
      />
    </div>
  );

  const columns: ListPageColumn<DiagnosisView>[] = [
    {
      key: 'categoryAr',
      label: 'الفئة',
      sortable: true,
      render: (d) => {
        const colorIdx = categoryColors[d.categoryAr];
        const customStyle = getCategoryBadgeStyle(colorIdx);
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEditTagColor({
                id: d.categoryAr,
                label: d.categoryAr,
                color: colorIdx ?? 1,
              });
            }}
            style={customStyle}
            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border border-primary/20 bg-primary/10 text-primary hover:opacity-85 transition-opacity"
            title="تعديل لون الفئة"
          >
            {d.categoryAr}
          </button>
        );
      },
    },
    {
      key: 'titleAr',
      label: 'عنوان التشخيص',
      sortable: true,
      render: (d) => (
        <div className="max-w-md">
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
        searchPlaceholder="بحث في الدليل الرسمي أو الفئات..."
        filtersSlot={categoryFilterSelect}
        groupByToggle={{
          label: 'تجميع حسب الفئة',
          active: groupByCat,
          onToggle: onToggleGroupByCat,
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
          groups={groupedDiagnoses}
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
              ? 'حاول تعديل عبارة البحث أو تغيير الفئة المحددة.'
              : 'يمكنك البدء بإنشاء تشخيص رسمي جديد للدليل.'
          }
          emptyAction={emptyAction}
          renderCard={(diag) => {
            const totalResources = getTotalResourcesCount(diag);
            const colorIdx = categoryColors[diag.categoryAr];
            const customStyle = getCategoryBadgeStyle(colorIdx);
            return (
              <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3.5 hover:border-slate-300 transition-colors flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onEditTagColor({
                          id: diag.categoryAr,
                          label: diag.categoryAr,
                          color: colorIdx ?? 1,
                        })
                      }
                      style={customStyle}
                      className="text-xs px-2.5 py-0.5 rounded-full font-semibold border border-primary/20 bg-primary/10 text-primary hover:opacity-85 transition-opacity"
                      title="تعديل لون الفئة"
                    >
                      {diag.categoryAr}
                    </button>
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      v{diag.version}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEdit(diag)}
                    className="text-sm font-bold text-slate-900 leading-snug text-start hover:text-primary transition-colors block"
                  >
                    {diag.titleAr}
                  </button>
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
          groups={groupedDiagnoses}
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
              ? 'حاول تعديل عبارة البحث أو تغيير الفئة المحددة.'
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
