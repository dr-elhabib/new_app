'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Eye,
  Filter,
  FolderClosed,
  Layers,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { DiagnosisView } from '@oriachad/shared';
import {
  ListPage,
  type ListPageAlertMessage,
  type ListPageColumn,
  type ListPageGroup,
  type SortOption,
} from '@/components/list-page';
import { diagnosesService } from '@/services/diagnoses.service';
import { DiagnosisDetailDialog } from './components/DiagnosisDetailDialog';

const PAGE_SIZE = 24;

const SORT_OPTIONS: readonly SortOption[] = [
  { value: 'categoryAr:asc', label: 'الفئة (أ-ي)' },
  { value: 'categoryAr:desc', label: 'الفئة (ي-أ)' },
  { value: 'titleAr:asc', label: 'العنوان (أ-ي)' },
  { value: 'titleAr:desc', label: 'العنوان (ي-أ)' },
  { value: 'version:desc', label: 'الأحدث إصداراً' },
];

function getResourcesCount(d: DiagnosisView): number {
  return (
    (d.supportStudents?.length ?? 0) +
    (d.supportCounselors?.length ?? 0) +
    (d.requiredProcedures?.length ?? 0) +
    (d.directionSheds?.length ?? 0)
  );
}

export default function CaseworkCataloguePage() {
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [allCategories, setAllCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState<string>('categoryAr');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [groupByCategory, setGroupByCategory] = useState(false);
  const [currentView, setCurrentView] = useState<'kanban' | 'list'>('list');
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState<ListPageAlertMessage | null>(null);

  const [selectedDiagId, setSelectedDiagId] = useState<number | null>(null);

  const selectedDiag = useMemo(
    () => diagnoses.find((d) => d.id === selectedDiagId) ?? null,
    [diagnoses, selectedDiagId],
  );

  // Debounce search input at 250ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadCatalogue = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    diagnosesService
      .list({ q: debouncedSearch, category: categoryFilter, sortBy, sortOrder })
      .then((data) => {
        if (cancelled) return;
        setDiagnoses(data);
        if (!categoryFilter && !debouncedSearch.trim()) {
          setTotalCount(data.length);
          setAllCategories(Array.from(new Set(data.map((d) => d.categoryAr).filter(Boolean))));
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const text = err instanceof Error ? err.message : 'فشل تحميل دليل التشخيصات.';
        setLoadError(text);
        setMsg({ type: 'err', text });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, categoryFilter, sortBy, sortOrder]);

  useEffect(() => {
    return loadCatalogue();
  }, [loadCatalogue]);

  const categories = useMemo(
    () =>
      allCategories.length > 0
        ? allCategories
        : Array.from(new Set(diagnoses.map((d) => d.categoryAr).filter(Boolean))),
    [allCategories, diagnoses],
  );

  const hasActiveFilters = Boolean(categoryFilter || search.trim());

  const safePage = Math.min(page, Math.max(1, Math.ceil(diagnoses.length / PAGE_SIZE)));

  const paginatedDiagnoses = useMemo(() => {
    if (groupByCategory) return diagnoses;
    const start = (safePage - 1) * PAGE_SIZE;
    return diagnoses.slice(start, start + PAGE_SIZE);
  }, [diagnoses, safePage, groupByCategory]);

  const groupedByCategory = useMemo<ListPageGroup<DiagnosisView>[] | undefined>(() => {
    if (!groupByCategory) return undefined;
    const map = new Map<string, DiagnosisView[]>();
    for (const d of diagnoses) {
      const cat = d.categoryAr || 'أخرى';
      const list = map.get(cat) ?? [];
      list.push(d);
      map.set(cat, list);
    }
    return Array.from(map.entries()).map(([cat, items]) => ({
      key: cat,
      label: cat,
      badge: String(items.length),
      items,
    }));
  }, [groupByCategory, diagnoses]);

  const totalSupports = useMemo(
    () => diagnoses.reduce((sum, d) => sum + d.supports.length, 0),
    [diagnoses],
  );

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCategoryFilter('');
    setPage(1);
  };

  const categoryFilterSelect =
    categories.length > 0 ? (
      <div className="relative">
        <Filter
          aria-hidden="true"
          className="absolute start-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400 pointer-events-none"
        />
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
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
    ) : undefined;

  const emptyAction = hasActiveFilters ? (
    <button
      type="button"
      onClick={clearFilters}
      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
    >
      <RotateCcw className="size-3.5" aria-hidden="true" />
      <span>إعادة ضبط الفلاتر</span>
    </button>
  ) : undefined;

  const diagColumns: ListPageColumn<DiagnosisView>[] = [
    {
      key: 'categoryAr',
      label: 'الفئة',
      sortable: true,
      render: (d) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
          {d.categoryAr}
        </span>
      ),
    },
    {
      key: 'titleAr',
      label: 'عنوان التشخيص',
      sortable: true,
      render: (d) => (
        <div className="max-w-md">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedDiagId(d.id);
            }}
            className="font-semibold text-slate-900 text-start hover:text-primary hover:underline transition-colors block"
          >
            {d.titleAr}
          </button>
          {d.descriptionAr && (
            <p className="text-xs text-slate-500 truncate mt-0.5">{d.descriptionAr}</p>
          )}
        </div>
      ),
    },
    {
      key: 'supports',
      label: 'أساليب الدعم',
      render: (d) => {
        const official = d.supports.filter((s) => s.origin === 'OFFICIAL').length;
        const mine = d.supports.filter((s) => s.origin === 'MINE').length;
        return (
          <span className="text-xs text-slate-600 tabular-nums">
            {official} رسمي
            {mine > 0 && <span className="text-primary font-semibold"> + {mine} خاص</span>}
          </span>
        );
      },
    },
    {
      key: 'resources',
      label: 'الموارد والدعامات الملحقة',
      headerClassName: 'text-center',
      cellClassName: 'text-center whitespace-nowrap',
      render: (d) => {
        const total = getResourcesCount(d);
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
        <span className="font-mono text-xs tabular-nums text-slate-500">v{d.version}</span>
      ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      headerClassName: 'text-center w-28',
      cellClassName: 'text-center whitespace-nowrap',
      render: (d) => (
        <ListPage.RowActions
          primary={{
            label: 'عرض',
            onClick: () => setSelectedDiagId(d.id),
            icon: <Eye className="size-3 text-slate-400" />,
          }}
        />
      ),
    },
  ];

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'المتابعة والإرشاد' }, { label: 'دليل التشخيصات' }]}
        title="دليل التشخيصات"
        subtitle="دليل وموارد التشخيص والدعم النفسي والتربوي المعتمدة للمستشارين."
      />

      <ListPage.Alert message={msg} onDismiss={() => setMsg(null)} />

      <ListPage.KpiRow columns={3}>
        <ListPage.KpiCard
          label="إجمالي التشخيصات"
          value={Math.max(totalCount, diagnoses.length)}
          loading={loading}
          tone="slate"
          active={categoryFilter === ''}
          onClick={() => {
            setCategoryFilter('');
            setPage(1);
          }}
          icon={<FolderClosed className="size-4" />}
        />
        <ListPage.KpiCard
          label="الفئات"
          value={categories.length}
          loading={loading}
          tone="sky"
          active={categoryFilter !== ''}
          icon={<Layers className="size-4" />}
        />
        <ListPage.KpiCard
          label="أساليب الدعم المتاحة"
          value={totalSupports}
          loading={loading}
          tone="emerald"
          icon={<Sparkles className="size-4" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="بحث في التشخيصات أو الإجراءات…"
          filtersSlot={categoryFilterSelect}
          groupByToggle={{
            label: 'تجميع حسب الفئة',
            active: groupByCategory,
            onToggle: () => setGroupByCategory((prev) => !prev),
          }}
          sortOptions={SORT_OPTIONS}
          sortValue={`${sortBy}:${sortOrder}`}
          onSortChange={(val) => {
            const [field, dir] = val.split(':') as [string, 'asc' | 'desc'];
            setSortBy(field);
            setSortOrder(dir);
            setPage(1);
          }}
          viewMode={currentView}
          onViewModeChange={(v) => setCurrentView(v as 'kanban' | 'list')}
          availableViews={['list', 'kanban']}
        />

        {currentView === 'list' ? (
          <ListPage.Table
            columns={diagColumns}
            items={paginatedDiagnoses}
            groups={groupedByCategory}
            getRowKey={(d) => d.id}
            loading={loading}
            loadingMessage="جاري تحميل دليل التشخيصات…"
            error={loadError}
            emptyMessage="لا توجد نتائج تطابق معايير البحث."
            emptyDescription="حاول تعديل عبارة البحث أو تغيير الفئة المحددة."
            emptyAction={emptyAction}
            onRowClick={(d) => setSelectedDiagId(d.id)}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(col, dir) => {
              setSortBy(col);
              setSortOrder(dir);
              setPage(1);
            }}
          />
        ) : (
          <ListPage.Kanban
            items={paginatedDiagnoses}
            groups={groupedByCategory}
            getItemKey={(d) => d.id}
            loading={loading}
            loadingMessage="جاري تحميل دليل التشخيصات…"
            error={loadError}
            emptyMessage="لا توجد نتائج تطابق معايير البحث."
            emptyDescription="حاول تعديل عبارة البحث أو تغيير الفئة المحددة."
            emptyAction={emptyAction}
            renderCard={(diag) => {
              const officialCount = diag.supports.filter((s) => s.origin === 'OFFICIAL').length;
              const mineCount = diag.supports.filter((s) => s.origin === 'MINE').length;
              const resourcesCount = getResourcesCount(diag);
              return (
                <button
                  type="button"
                  onClick={() => setSelectedDiagId(diag.id)}
                  className="text-start w-full border border-slate-200/80 rounded-xl p-5 bg-white space-y-3 cursor-pointer hover:border-slate-300 hover:shadow-sm transition-colors shadow-2xs flex flex-col justify-between h-full"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                        {diag.categoryAr}
                      </span>
                      <span className="text-xs font-mono text-slate-400 tabular-nums">
                        v{diag.version}
                      </span>
                    </div>
                    <h3 className="text-base font-bold mt-2.5 text-slate-900 leading-snug">
                      {diag.titleAr}
                    </h3>
                    {diag.descriptionAr && (
                      <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
                        {diag.descriptionAr}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 w-full">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <BookOpen className="size-3.5 text-slate-400" aria-hidden="true" />
                        {officialCount} رسمي
                      </span>
                      {resourcesCount > 0 && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Layers className="size-3.5 text-slate-400" aria-hidden="true" />
                          {resourcesCount} مورد
                        </span>
                      )}
                    </div>
                    {mineCount > 0 && (
                      <span className="text-primary font-semibold tabular-nums">
                        +{mineCount} خاص بي
                      </span>
                    )}
                  </div>
                </button>
              );
            }}
          />
        )}

        {!groupByCategory && (
          <ListPage.Pagination
            page={safePage}
            limit={PAGE_SIZE}
            total={diagnoses.length}
            onPageChange={setPage}
          />
        )}
      </ListPage.Card>

      <DiagnosisDetailDialog
        diagnosis={selectedDiag}
        onClose={() => setSelectedDiagId(null)}
      />
    </ListPage>
  );
}
