'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Eye, FolderClosed, Layers, Sparkles } from 'lucide-react';
import type { DiagnosisView } from '@oriachad/shared';
import { ListPage, type ListPageColumn, type ListPageGroup } from '@/components/list-page';
import { toast } from '@/components/ui/use-toast';
import { diagnosesService } from '@/services/diagnoses.service';
import { DiagnosisDetailDialog } from './components/DiagnosisDetailDialog';
import { SupportCreateModal } from './components/SupportCreateModal';

const PAGE_SIZE = 24;

const SORT_OPTIONS = [
  { value: 'categoryAr:asc', label: 'الفئة (أ-ي)' },
  { value: 'titleAr:asc', label: 'العنوان (أ-ي)' },
  { value: 'version:desc', label: 'الأحدث إصداراً' },
] as const;

export default function CaseworkCataloguePage() {
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState<string>('categoryAr');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [groupByCategory, setGroupByCategory] = useState(false);
  const [currentView, setCurrentView] = useState<'kanban' | 'list'>('kanban');
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [selectedDiagId, setSelectedDiagId] = useState<number | null>(null);
  const [supportModalOpen, setSupportModalOpen] = useState(false);

  const selectedDiag = useMemo(
    () => diagnoses.find((d) => d.id === selectedDiagId) ?? null,
    [diagnoses, selectedDiagId],
  );

  const loadCatalogue = useCallback(() => {
    setLoading(true);
    diagnosesService
      .list({ q: search, category: categoryFilter, sortBy, sortOrder })
      .then((data) => {
        setDiagnoses(data);
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل دليل التشخيصات.',
        });
      })
      .finally(() => setLoading(false));
  }, [search, categoryFilter, sortBy, sortOrder]);

  useEffect(() => {
    loadCatalogue();
  }, [loadCatalogue]);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter, sortBy, sortOrder]);

  const categories = useMemo(
    () => Array.from(new Set(diagnoses.map((d) => d.categoryAr))),
    [diagnoses],
  );

  const quickFilters = useMemo(
    () => [
      { id: '', label: 'جميع الفئات' },
      ...categories.slice(0, 4).map((c) => ({ id: c, label: c })),
    ],
    [categories],
  );

  const paginatedDiagnoses = useMemo(() => {
    if (groupByCategory) return diagnoses;
    const start = (page - 1) * PAGE_SIZE;
    return diagnoses.slice(start, start + PAGE_SIZE);
  }, [diagnoses, page, groupByCategory]);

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
      items,
    }));
  }, [groupByCategory, diagnoses]);

  const totalSupports = useMemo(
    () => diagnoses.reduce((sum, d) => sum + d.supports.length, 0),
    [diagnoses],
  );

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
        <button
          type="button"
          onClick={() => setSelectedDiagId(d.id)}
          className="font-semibold text-slate-900 text-start hover:text-blue-600 hover:underline transition-colors block"
        >
          {d.titleAr}
        </button>
      ),
    },
    {
      key: 'supports',
      label: 'أساليب الدعم',
      render: (d) => {
        const official = d.supports.filter((s) => s.origin === 'OFFICIAL').length;
        const mine = d.supports.filter((s) => s.origin === 'MINE').length;
        return (
          <span className="text-xs text-slate-500">
            {official} رسمي{mine > 0 ? ` + ${mine} خاص` : ''}
          </span>
        );
      },
    },
    {
      key: 'resources',
      label: 'الموارد والدعامات الملحقة',
      render: (d) => {
        const total =
          (d.supportStudents?.length ?? 0) +
          (d.supportCounselors?.length ?? 0) +
          (d.requiredProcedures?.length ?? 0) +
          (d.directionSheds?.length ?? 0);
        return (
          <span className="text-xs text-slate-500">
            {total > 0 ? `${total} مورد ملحق` : '—'}
          </span>
        );
      },
    },
    {
      key: 'version',
      label: 'الإصدار',
      sortable: true,
      render: (d) => (
        <span className="font-mono text-xs tabular-nums text-slate-500">v{d.version}</span>
      ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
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
        subtitle="دليل وموارد التشخيص والدعم النفسي والتربوي"
      />

      <ListPage.Alert message={msg} onDismiss={() => setMsg(null)} />

      <ListPage.KpiRow columns={3}>
        <ListPage.KpiCard
          label="إجمالي التشخيصات"
          value={diagnoses.length}
          loading={loading}
          tone="slate"
          active={categoryFilter === ''}
          onClick={() => setCategoryFilter('')}
          icon={<FolderClosed className="size-4" />}
        />
        <ListPage.KpiCard
          label="الفئات"
          value={categories.length}
          loading={loading}
          tone="sky"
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
          onSearchChange={setSearch}
          searchPlaceholder="بحث في التشخيصات أو الإجراءات…"
          quickFilters={quickFilters}
          activeQuickFilter={categoryFilter}
          onQuickFilterChange={setCategoryFilter}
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
          }}
          viewMode={currentView}
          onViewModeChange={(v) => setCurrentView(v as 'kanban' | 'list')}
          availableViews={['kanban', 'list']}
        />

        {currentView === 'list' ? (
          <ListPage.Table
            columns={diagColumns}
            items={paginatedDiagnoses}
            groups={groupedByCategory}
            getRowKey={(d) => d.id}
            loading={loading}
            loadingMessage="جاري تحميل دليل التشخيصات…"
            emptyMessage="لا توجد نتائج تطابق معايير البحث."
            emptyDescription="حاول تعديل عبارة البحث أو تغيير الفئة المحددة."
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(col, dir) => {
              setSortBy(col);
              setSortOrder(dir);
            }}
          />
        ) : (
          <ListPage.Kanban
            items={paginatedDiagnoses}
            groups={groupedByCategory}
            getItemKey={(d) => d.id}
            loading={loading}
            loadingMessage="جاري تحميل دليل التشخيصات…"
            emptyMessage="لا توجد نتائج تطابق معايير البحث."
            emptyDescription="حاول تعديل عبارة البحث أو تغيير الفئة المحددة."
            renderCard={(diag) => {
              const officialCount = diag.supports.filter((s) => s.origin === 'OFFICIAL').length;
              const mineCount = diag.supports.filter((s) => s.origin === 'MINE').length;
              return (
                <button
                  type="button"
                  onClick={() => setSelectedDiagId(diag.id)}
                  className="text-start w-full border border-slate-200/80 rounded-xl p-5 bg-white space-y-3 cursor-pointer hover:border-slate-400 transition-colors shadow-2xs flex flex-col justify-between h-full"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                        {diag.categoryAr}
                      </span>
                      <span className="text-xs font-mono text-slate-400">v{diag.version}</span>
                    </div>
                    <h3 className="text-base font-bold mt-2 text-slate-900">{diag.titleAr}</h3>
                    {diag.descriptionAr && (
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                        {diag.descriptionAr}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 w-full">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="size-3" />
                      {officialCount} إجراء رسمي
                    </span>
                    {mineCount > 0 && (
                      <span className="text-blue-600 font-medium">+{mineCount} إجراء خاص بي</span>
                    )}
                  </div>
                </button>
              );
            }}
          />
        )}

        {!groupByCategory && (
          <ListPage.Pagination
            page={page}
            limit={PAGE_SIZE}
            total={diagnoses.length}
            onPageChange={setPage}
          />
        )}
      </ListPage.Card>

      <DiagnosisDetailDialog
        diagnosis={selectedDiag}
        onClose={() => setSelectedDiagId(null)}
        onAddSupport={() => setSupportModalOpen(true)}
        onSuggested={() => {
          setMsg({ type: 'ok', text: 'تم إرسال المقترح إلى الإدارة للمراجعة.' });
          loadCatalogue();
        }}
        onError={(message) => toast({ title: message, variant: 'destructive' })}
      />

      <SupportCreateModal
        open={supportModalOpen}
        onClose={() => setSupportModalOpen(false)}
        diagnosisId={selectedDiag?.id ?? null}
        onSuccess={() => {
          setMsg({ type: 'ok', text: 'تمت إضافة إجراء الدعم الخاص بك بنجاح.' });
          loadCatalogue();
        }}
        onError={(message) => toast({ title: message, variant: 'destructive' })}
      />
    </ListPage>
  );
}
