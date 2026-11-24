'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Eye, FolderClosed, Layers, Sparkles } from 'lucide-react';
import type { DiagnosisView, MergedSupportItem } from '@oriachad/shared';
import { ListPage, type ListPageColumn, type ListPageGroup } from '@/components/list-page';
import { OdooGroup } from '@/components/odoo/layout';
import { toast } from '@/components/ui/use-toast';
import { diagnosesService } from '@/services/diagnoses.service';
import { supportsService } from '@/services/supports.service';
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

  const [selectedDiag, setSelectedDiag] = useState<DiagnosisView | null>(null);
  const [supportModalOpen, setSupportModalOpen] = useState(false);

  const loadCatalogue = useCallback(() => {
    setLoading(true);
    diagnosesService
      .list({ q: search, category: categoryFilter, sortBy, sortOrder })
      .then((data) => {
        setDiagnoses(data);
        if (selectedDiag) {
          const fresh = data.find((d) => d.id === selectedDiag.id);
          if (fresh) setSelectedDiag(fresh);
        }
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل دليل التشخيصات.',
        });
      })
      .finally(() => setLoading(false));
  }, [search, categoryFilter, sortBy, sortOrder, selectedDiag]);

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

  const handleSuggest = async (supportId: number) => {
    try {
      await supportsService.suggest(supportId);
      setMsg({ type: 'ok', text: 'تم إرسال المقترح إلى الإدارة للمراجعة.' });
      loadCatalogue();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل إرسال المقترح.',
        variant: 'destructive',
      });
    }
  };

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
          onClick={() => setSelectedDiag(d)}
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
            label: 'معاينة',
            onClick: () => setSelectedDiag(d),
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
                  onClick={() => setSelectedDiag(diag)}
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

      {selectedDiag && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-start justify-between gap-4 shrink-0">
              <div>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
                  {selectedDiag.categoryAr}
                </span>
                <h2 className="text-xl font-bold mt-1.5 text-foreground">{selectedDiag.titleAr}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDiag(null)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
                aria-label="إغلاق"
              >
                ✕
              </button>
            </div>

            <div className="px-6 py-5 space-y-5 overflow-y-auto flex-1 min-h-0">
              {selectedDiag.descriptionAr && (
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-muted-foreground">الوصف التشخيصي:</h4>
                  <p className="text-sm bg-muted/40 p-3 rounded-md">{selectedDiag.descriptionAr}</p>
                </div>
              )}

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-foreground">أساليب وإجراءات الدعم التربوي المتاحة:</h4>
                  <button
                    type="button"
                    onClick={() => setSupportModalOpen(true)}
                    className="text-xs px-2.5 py-1 bg-primary/10 text-primary hover:bg-primary/20 rounded font-medium transition-colors"
                  >
                    + إضافة دعم خاص بي
                  </button>
                </div>

                <div className="space-y-2">
                  {selectedDiag.supports.map((sup: MergedSupportItem) => (
                    <div
                      key={sup.key}
                      className={`p-3 rounded-lg border text-sm space-y-1 ${
                        sup.origin === 'MINE'
                          ? 'border-primary/40 bg-primary/5'
                          : 'border-border bg-card'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">{sup.titleAr}</span>
                        <div className="flex items-center gap-2">
                          {sup.origin === 'MINE' ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary text-primary-foreground font-semibold">
                              خاص بي
                            </span>
                          ) : (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                              رسمي
                            </span>
                          )}

                          {sup.origin === 'MINE' && sup.id && (
                            <>
                              {sup.suggestionStatus === 'PENDING' ? (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-800 border border-amber-500/20">
                                  قيد مراجعة الإدارة
                                </span>
                              ) : sup.suggestionStatus === 'ACCEPTED' ? (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-800 border border-emerald-500/20">
                                  معتمد رسمياً
                                </span>
                              ) : sup.suggestionStatus === 'DECLINED' ? (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-destructive/10 text-destructive border border-destructive/20">
                                  مرفوض
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleSuggest(sup.id!)}
                                  className="text-[11px] text-primary hover:underline font-medium"
                                >
                                  اقتراح على الإدارة
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">{sup.bodyAr}</p>
                    </div>
                  ))}
                </div>
              </div>

              {(selectedDiag.supportStudents?.length ?? 0) > 0 && (
                <OdooGroup title={`دعامات التلميذ (${selectedDiag.supportStudents.length})`}>
                  <div className="space-y-1.5 col-span-2">
                    {selectedDiag.supportStudents.map((ss) => (
                      <div
                        key={ss.id}
                        className="flex items-center justify-between p-2 rounded-md border border-border bg-card text-xs"
                      >
                        <span className="font-semibold text-foreground">{ss.nameAr}</span>
                        {ss.url && (
                          <a
                            href={ss.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-primary hover:underline font-medium text-[11px]"
                          >
                            معاينة الوثيقة
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </OdooGroup>
              )}

              {(selectedDiag.supportCounselors?.length ?? 0) > 0 && (
                <OdooGroup title={`دعامات المستشار (${selectedDiag.supportCounselors.length})`}>
                  <div className="space-y-1.5 col-span-2">
                    {selectedDiag.supportCounselors.map((sc) => (
                      <div
                        key={sc.id}
                        className="flex items-center justify-between p-2 rounded-md border border-border bg-card text-xs"
                      >
                        <span className="font-semibold text-foreground">{sc.nameAr}</span>
                        {sc.url && (
                          <a
                            href={sc.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-primary hover:underline font-medium text-[11px]"
                          >
                            معاينة الوثيقة
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </OdooGroup>
              )}

              {(selectedDiag.requiredProcedures?.length ?? 0) > 0 && (
                <OdooGroup title={`الإجراءات المطلوبة (${selectedDiag.requiredProcedures.length})`}>
                  <ul className="list-disc list-inside text-xs space-y-1 text-muted-foreground col-span-2">
                    {selectedDiag.requiredProcedures.map((rp) => (
                      <li key={rp.id}>{rp.nameAr}</li>
                    ))}
                  </ul>
                </OdooGroup>
              )}

              {(selectedDiag.directionSheds?.length ?? 0) > 0 && (
                <OdooGroup title={`التوجيهات (${selectedDiag.directionSheds.length})`}>
                  <ul className="list-disc list-inside text-xs space-y-1 text-muted-foreground col-span-2">
                    {selectedDiag.directionSheds.map((ds) => (
                      <li key={ds.id}>{ds.nameAr}</li>
                    ))}
                  </ul>
                </OdooGroup>
              )}

              {selectedDiag.legalProcedures.length > 0 && (
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-muted-foreground">
                    الإجراءات الإدارية والقانونية:
                  </h4>
                  <ul className="list-disc list-inside text-xs space-y-1 text-muted-foreground">
                    {selectedDiag.legalProcedures.map((proc, i) => (
                      <li key={i}>{proc}</li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedDiag.directions.length > 0 && (
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-muted-foreground">
                    التوجيهات والجهات الخارجية:
                  </h4>
                  <ul className="list-disc list-inside text-xs space-y-1 text-muted-foreground">
                    {selectedDiag.directions.map((dir, i) => (
                      <li key={i}>{dir}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex items-center justify-between shrink-0">
              <span className="text-xs font-mono text-muted-foreground">الإصدار: v{selectedDiag.version}</span>
              <button
                type="button"
                onClick={() => setSelectedDiag(null)}
                className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-4 text-xs font-medium text-foreground hover:bg-muted transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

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
