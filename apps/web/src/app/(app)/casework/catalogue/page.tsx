'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Eye,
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
  type QuickFilterOption,
  type SortOption,
} from '@/components/list-page';
import { diagnosesService } from '@/services/diagnoses.service';
import { DiagnosisDetailDialog } from './components/DiagnosisDetailDialog';

const PAGE_SIZE = 24;

const ANALYSIS_FILTERS: QuickFilterOption[] = [
  { id: 'ALL', label: 'الكل' },
  { id: 'PAST_SCHOOLING', label: 'الماضي الدراسي' },
  { id: 'TERM_ANALYSIS', label: 'تحليل نتائج الفصل' },
  { id: 'STREAM_FIT', label: 'التوجيه المسبق' },
  { id: 'PROGRESSIVE_ORIENTATION', label: 'التوجيه التدريجي' },
  { id: 'EDUCATIONAL_ORGANIZATION', label: 'التنظيم التربوي' },
];

const SORT_OPTIONS: readonly SortOption[] = [
  { value: 'titleAr:asc', label: 'التشخيص (أ-ي)' },
  { value: 'titleAr:desc', label: 'التشخيص (ي-أ)' },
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
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [analysisFilter, setAnalysisFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<string>('titleAr');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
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
      .list({
        q: debouncedSearch,
        analysis: analysisFilter !== 'ALL' ? analysisFilter : undefined,
        sortBy,
        sortOrder,
      })
      .then((data) => {
        if (cancelled) return;
        setDiagnoses(data);
        if (!debouncedSearch.trim() && analysisFilter === 'ALL') {
          setTotalCount(data.length);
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
  }, [analysisFilter, debouncedSearch, sortBy, sortOrder]);

  useEffect(() => {
    return loadCatalogue();
  }, [loadCatalogue]);

  const hasActiveFilters = Boolean(search.trim()) || analysisFilter !== 'ALL';

  const safePage = Math.min(page, Math.max(1, Math.ceil(diagnoses.length / PAGE_SIZE)));

  const paginatedDiagnoses = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return diagnoses.slice(start, start + PAGE_SIZE);
  }, [diagnoses, safePage]);

  const totalSupports = useMemo(
    () => diagnoses.reduce((sum, d) => sum + d.supports.length, 0),
    [diagnoses],
  );

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setAnalysisFilter('ALL');
    setPage(1);
  };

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
      key: 'titleAr',
      label: 'التشخيص',
      sortable: true,
      render: (d) => (
        <div className="max-w-lg">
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

      <ListPage.KpiRow columns={2}>
        <ListPage.KpiCard
          label="إجمالي التشخيصات"
          value={Math.max(totalCount, diagnoses.length)}
          loading={loading}
          tone="slate"
          active
          icon={<FolderClosed className="size-4" />}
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
          searchPlaceholder="بحث في التشخيصات أو الوصف…"
          quickFilters={ANALYSIS_FILTERS}
          activeQuickFilter={analysisFilter}
          onQuickFilterChange={(id) => {
            setAnalysisFilter(id);
            setPage(1);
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
            getRowKey={(d) => d.id}
            loading={loading}
            loadingMessage="جاري تحميل دليل التشخيصات…"
            error={loadError}
            emptyMessage="لا توجد نتائج تطابق معايير البحث."
            emptyDescription="حاول تعديل عبارة البحث."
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
            getItemKey={(d) => d.id}
            loading={loading}
            loadingMessage="جاري تحميل دليل التشخيصات…"
            error={loadError}
            emptyMessage="لا توجد نتائج تطابق معايير البحث."
            emptyDescription="حاول تعديل عبارة البحث."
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
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        {diag.titleAr}
                      </h3>
                      <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                        v{diag.version}
                      </span>
                    </div>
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

        <ListPage.Pagination
          page={safePage}
          limit={PAGE_SIZE}
          total={diagnoses.length}
          onPageChange={setPage}
        />
      </ListPage.Card>

      <DiagnosisDetailDialog
        diagnosis={selectedDiag}
        onClose={() => setSelectedDiagId(null)}
      />
    </ListPage>
  );
}
