'use client';

import { useCallback, useEffect, useState } from 'react';
import type { DiagnosisView, MergedSupportItem } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooEmptyState, OdooInput, OdooTextarea } from '@/components/odoo/inputs';
import { OdooGroup } from '@/components/odoo/layout';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';

type DiagnosisListItem = Omit<DiagnosisView, 'id'> & { id: string };

export default function CaseworkCataloguePage() {
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState<string>('categoryAr');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [groupByCat, setGroupByCat] = useState(false);
  const [currentView, setCurrentView] = useState<'kanban' | 'list'>('kanban');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [selectedDiag, setSelectedDiag] = useState<DiagnosisView | null>(null);

  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [supportTitle, setSupportTitle] = useState('');
  const [supportBody, setSupportBody] = useState('');
  const [savingSupport, setSavingSupport] = useState(false);

  const loadCatalogue = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('q', search);
    if (categoryFilter) params.set('category', categoryFilter);
    if (sortBy) params.set('sortBy', sortBy);
    if (sortOrder) params.set('sortOrder', sortOrder);

    apiFetch<DiagnosisView[]>(`/diagnoses?${params.toString()}`)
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

  const categories = Array.from(new Set(diagnoses.map((d) => d.categoryAr)));

  const handleCreateSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDiag) return;
    setSavingSupport(true);
    try {
      await apiFetch('/supports', {
        method: 'POST',
        body: JSON.stringify({
          diagnosisId: selectedDiag.id,
          titleAr: supportTitle,
          bodyAr: supportBody,
        }),
      });
      setSupportModalOpen(false);
      setSupportTitle('');
      setSupportBody('');
      setMsg({ type: 'ok', text: 'تمت إضافة إجراء الدعم الخاص بك بنجاح.' });
      loadCatalogue();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل حفظ إجراء الدعم.',
        variant: 'destructive',
      });
    } finally {
      setSavingSupport(false);
    }
  };

  const handleSuggest = async (supportId: number) => {
    try {
      await apiFetch(`/supports/${supportId}/suggest`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تم إرسال المقترح إلى الإدارة للمراجعة.' });
      loadCatalogue();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل إرسال المقترح.',
        variant: 'destructive',
      });
    }
  };

  const filterOptions = [
    { id: '', label: 'جميع الفئات', active: categoryFilter === '' },
    ...categories.map((c) => ({ id: c, label: c, active: categoryFilter === c })),
  ];

  const diagColumns: OdooListColumn<DiagnosisListItem>[] = [
    {
      key: 'categoryAr',
      label: 'الفئة',
      sortable: true,
      render: (_val, d) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary">
          {d.categoryAr}
        </span>
      ),
    },
    {
      key: 'titleAr',
      label: 'عنوان التشخيص',
      sortable: true,
      render: (_val, d) => (
        <button
          type="button"
          onClick={() => {
            const original = diagnoses.find((diag) => diag.id === Number(d.id));
            if (original) setSelectedDiag(original);
          }}
          className="font-semibold text-foreground text-start hover:text-primary hover:underline transition-colors block"
        >
          {d.titleAr}
        </button>
      ),
    },
    {
      key: 'supports',
      label: 'أساليب الدعم',
      render: (_val, d) => {
        const official = d.supports.filter((s) => s.origin === 'OFFICIAL').length;
        const mine = d.supports.filter((s) => s.origin === 'MINE').length;
        return (
          <span className="text-xs text-muted-foreground">
            {official} رسمي{mine > 0 ? ` + ${mine} خاص` : ''}
          </span>
        );
      },
    },
    {
      key: 'resources',
      label: 'الموارد والدعامات الملحقة',
      render: (_val, d) => {
        const total =
          (d.supportStudents?.length ?? 0) +
          (d.supportCounselors?.length ?? 0) +
          (d.requiredProcedures?.length ?? 0) +
          (d.directionSheds?.length ?? 0);
        return (
          <span className="text-xs text-muted-foreground">
            {total > 0 ? `${total} مورد ملحق` : '—'}
          </span>
        );
      },
    },
    {
      key: 'version',
      label: 'الإصدار',
      sortable: true,
      render: (_val, d) => (
        <span className="font-mono text-xs tabular-nums text-muted-foreground">v{d.version}</span>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, d) => (
        <button
          type="button"
          onClick={() => {
            const original = diagnoses.find((diag) => diag.id === Number(d.id));
            if (original) setSelectedDiag(original);
          }}
          className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-card px-3 text-xs font-medium text-foreground hover:bg-muted transition-colors"
        >
          معاينة وتفاصيل ←
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <ControlPanel
        breadcrumbs={[
          { label: 'المتابعة والإرشاد', href: '/casework/catalogue' },
          { label: 'دليل التشخيصات' },
        ]}
        title="دليل التشخيصات"
        subtitle="دليل وموارد التشخيص والدعم النفسي والتربوي"
        searchPlaceholder="بحث في التشخيصات أو الإجراءات…"
        searchQuery={search}
        onSearchChange={setSearch}
        filterOptions={filterOptions}
        onFilterToggle={(id) => setCategoryFilter((prev) => (prev === id ? '' : id))}
        groupByOptions={[
          { id: 'category', label: 'الفئة الرئيسية', active: groupByCat },
        ]}
        onGroupByToggle={(id) => {
          if (id === 'category') setGroupByCat((prev) => !prev);
        }}
        activeFilters={categoryFilter ? [{ id: categoryFilter, label: categoryFilter }] : []}
        onFilterRemove={() => setCategoryFilter('')}
        currentView={currentView}
        onViewChange={(v) => setCurrentView(v as 'kanban' | 'list')}
        availableViews={['kanban', 'list']}
      />

      {msg && (
        <div
          role="alert"
          className={`p-4 rounded-xl text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800'
              : 'bg-destructive/10 border-destructive/20 text-destructive'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">
          جاري تحميل دليل التشخيصات…
        </div>
      ) : diagnoses.length === 0 ? (
        <OdooEmptyState
          title="لا توجد نتائج تطابق معايير البحث."
          description="حاول تعديل عبارة البحث أو تغيير الفئة المحددة."
        />
      ) : currentView === 'list' ? (
        <OdooListView<DiagnosisListItem>
          columns={diagColumns}
          data={diagnoses.map((d) => ({ ...d, id: String(d.id) }))}
          emptyMessage="لا توجد تشخيصات مسجلة حالياً."
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={(col, dir) => {
            setSortBy(col);
            setSortOrder(dir);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {diagnoses.map((diag) => {
            const officialCount = diag.supports.filter((s) => s.origin === 'OFFICIAL').length;
            const mineCount = diag.supports.filter((s) => s.origin === 'MINE').length;
            return (
              <div
                key={diag.id}
                onClick={() => setSelectedDiag(diag)}
                className="border border-border rounded-xl p-5 bg-card space-y-3 cursor-pointer hover:border-primary/50 transition-colors shadow-2xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground">
                      {diag.categoryAr}
                    </span>
                    <span className="text-xs font-mono text-muted-foreground">v{diag.version}</span>
                  </div>
                  <h3 className="text-base font-bold mt-2 text-foreground">{diag.titleAr}</h3>
                  {diag.descriptionAr && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {diag.descriptionAr}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                  <span>{officialCount} إجراء رسمي</span>
                  {mineCount > 0 && (
                    <span className="text-primary font-medium">+{mineCount} إجراء خاص بي</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Diagnosis Drawer / Preview Modal */}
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

              {/* Support Students */}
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

              {/* Support Counselors */}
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

              {/* Required Procedures */}
              {(selectedDiag.requiredProcedures?.length ?? 0) > 0 && (
                <OdooGroup title={`الإجراءات المطلوبة (${selectedDiag.requiredProcedures.length})`}>
                  <ul className="list-disc list-inside text-xs space-y-1 text-muted-foreground col-span-2">
                    {selectedDiag.requiredProcedures.map((rp) => (
                      <li key={rp.id}>{rp.nameAr}</li>
                    ))}
                  </ul>
                </OdooGroup>
              )}

              {/* Direction Sheds */}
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

      {/* Add Private Support Modal */}
      {supportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-lg font-bold text-foreground">إضافة إجراء دعم خاص بك</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  هذا الإجراء سيكون متاحاً لك فقط أثناء المقابلات الفردية والجماعية لهذا التشخيص.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSupportModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateSupport} className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1 min-h-0">
                <OdooGroup title="بيانات إجراء الدعم المقترح" colSpan={1}>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">عنوان الإجراء:</label>
                    <OdooInput
                      type="text"
                      required
                      placeholder="مثال: تقنية البطاقات الملونة للتنظيم الذاتي"
                      value={supportTitle}
                      onChange={(e) => setSupportTitle(e.target.value)}
                      onClear={() => setSupportTitle('')}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">تفاصيل الإجراء وكيفية تطبيقه:</label>
                    <OdooTextarea
                      required
                      rows={4}
                      placeholder="شرح الإجراء والخطوات العملية..."
                      value={supportBody}
                      onChange={(e) => setSupportBody(e.target.value)}
                      onClear={() => setSupportBody('')}
                    />
                  </div>
                </OdooGroup>
              </div>

              <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setSupportModalOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingSupport}
                  className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  {savingSupport ? 'جاري الحفظ…' : 'حفظ الدعم'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
