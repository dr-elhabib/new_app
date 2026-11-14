'use client';

import { useCallback, useEffect, useState } from 'react';
import type { DiagnosisView, MergedSupportItem } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';

export default function CaseworkCataloguePage() {
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Selected Diagnosis for Preview Drawer
  const [selectedDiag, setSelectedDiag] = useState<DiagnosisView | null>(null);

  // Private Support Modal
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [supportTitle, setSupportTitle] = useState('');
  const [supportBody, setSupportBody] = useState('');
  const [savingSupport, setSavingSupport] = useState(false);

  const loadCatalogue = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('q', search);
    if (categoryFilter) params.set('category', categoryFilter);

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
  }, [search, categoryFilter, selectedDiag]);

  useEffect(() => {
    loadCatalogue();
  }, [loadCatalogue]);

  // Categories list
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

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">دليل التشخيصات وإجراءات الدعم التربوي</h1>
          <p className="text-sm text-muted-foreground mt-1">
            دليل رسمي للتشخيصات النفسية والتربوية مع إمكانية إضافة وتخصيص أساليب الدعم الخاصة بك
          </p>
        </div>
      </div>

      {msg && (
        <div
          className={`p-4 rounded-md text-sm border ${
            msg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'bg-destructive/10 text-destructive border-destructive/20'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center gap-4 bg-card border rounded-lg p-4">
        <div className="flex-1 min-w-[240px]">
          <input
            type="text"
            placeholder="بحث في التشخيصات أو الإجراءات..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full border rounded-md px-3 py-1.5 text-sm bg-background"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium">الفئة:</label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="border rounded px-3 py-1.5 text-sm bg-background"
          >
            <option value="">جميع الفئات</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Catalogue Cards Grid */}
      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">
          جاري تحميل دليل التشخيصات...
        </div>
      ) : diagnoses.length === 0 ? (
        <div className="p-12 text-center text-muted-foreground text-sm border border-dashed rounded-lg bg-card">
          لا توجد نتائج تطابق معايير البحث.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {diagnoses.map((diag) => {
            const officialCount = diag.supports.filter((s) => s.origin === 'OFFICIAL').length;
            const mineCount = diag.supports.filter((s) => s.origin === 'MINE').length;
            return (
              <div
                key={diag.id}
                onClick={() => setSelectedDiag(diag)}
                className="border rounded-lg p-5 bg-card space-y-3 cursor-pointer hover:border-primary transition shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground">
                      {diag.categoryAr}
                    </span>
                    <span className="text-xs font-mono text-muted-foreground">v{diag.version}</span>
                  </div>
                  <h3 className="text-base font-bold mt-2">{diag.titleAr}</h3>
                  {diag.descriptionAr && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {diag.descriptionAr}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t flex items-center justify-between text-xs text-muted-foreground">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card border rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
            <div className="p-5 border-b flex items-start justify-between gap-4">
              <div>
                <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground">
                  {selectedDiag.categoryAr}
                </span>
                <h2 className="text-xl font-bold mt-1">{selectedDiag.titleAr}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDiag(null)}
                className="text-muted-foreground hover:text-foreground text-lg px-2"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-5 overflow-y-auto flex-1">
              {selectedDiag.descriptionAr && (
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-muted-foreground">الوصف التشخيصي:</h4>
                  <p className="text-sm bg-muted/40 p-3 rounded-md">{selectedDiag.descriptionAr}</p>
                </div>
              )}

              {/* Supports List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold">أساليب وإجراءات الدعم التربوي المتاحة:</h4>
                  <button
                    type="button"
                    onClick={() => setSupportModalOpen(true)}
                    className="text-xs px-2.5 py-1 bg-primary/10 text-primary hover:bg-primary/20 rounded font-medium transition"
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
                        <span className="font-semibold">{sup.titleAr}</span>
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
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300">
                                  قيد مراجعة الإدارة
                                </span>
                              ) : sup.suggestionStatus === 'ACCEPTED' ? (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300">
                                  معتمد رسمياً
                                </span>
                              ) : sup.suggestionStatus === 'DECLINED' ? (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-950/60 dark:text-rose-300">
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

              {/* Legal Procedures */}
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

              {/* Directions */}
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

            <div className="p-4 border-t flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedDiag(null)}
                className="px-4 py-2 border rounded-md text-sm hover:bg-muted transition"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Private Support Modal */}
      {supportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card border rounded-lg shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold">إضافة إجراء دعم خاص بك</h3>
            <p className="text-xs text-muted-foreground">
              هذا الإجراء سيكون متاحاً لك فقط أثناء المقابلات الفردية والجماعية لهذا التشخيص.
            </p>

            <form onSubmit={handleCreateSupport} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium">عنوان الإجراء:</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: تقنية البطاقات الملونة للتنظيم الذاتي"
                  value={supportTitle}
                  onChange={(e) => setSupportTitle(e.target.value)}
                  className="w-full border rounded-md p-2 text-sm bg-background"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium">تفاصيل الإجراء وكيفية تطبيقه:</label>
                <textarea
                  required
                  rows={4}
                  placeholder="شرح الإجراء والخطوات العملية..."
                  value={supportBody}
                  onChange={(e) => setSupportBody(e.target.value)}
                  className="w-full border rounded-md p-2 text-sm bg-background"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSupportModalOpen(false)}
                  className="px-4 py-2 border rounded-md text-sm hover:bg-muted transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingSupport}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition"
                >
                  {savingSupport ? 'جاري الحفظ...' : 'حفظ الدعم'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
