'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type {
  AdviserSupportDto,
  CreateDiagnosisInput,
  DiagnosisSupport,
  DiagnosisView,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';

export default function AdminDiagnosesPage() {
  const [activeTab, setActiveTab] = useState<'catalogue' | 'suggestions'>('catalogue');

  // Catalogue state
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Suggestions state
  const [suggestions, setSuggestions] = useState<AdviserSupportDto[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Modal State for Diagnosis Create/Edit
  const [diagModalOpen, setDiagModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [categoryAr, setCategoryAr] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [supports, setSupports] = useState<DiagnosisSupport[]>([]);
  const [legalProcedures, setLegalProcedures] = useState<string[]>([]);
  const [directions, setDirections] = useState<string[]>([]);
  const [savingDiag, setSavingDiag] = useState(false);

  // Temp item inputs for lists
  const [tempSupportTitle, setTempSupportTitle] = useState('');
  const [tempSupportBody, setTempSupportBody] = useState('');
  const [tempProc, setTempProc] = useState('');
  const [tempDir, setTempDir] = useState('');

  const loadDiagnoses = useCallback(() => {
    setLoading(true);
    apiFetch<DiagnosisView[]>('/admin/diagnoses')
      .then((data) => setDiagnoses(data))
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل التشخيصات.',
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const loadSuggestions = useCallback(() => {
    setLoadingSuggestions(true);
    apiFetch<AdviserSupportDto[]>('/admin/supports/suggestions')
      .then((data) => setSuggestions(data))
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل مقترحات المستشارين.',
        });
      })
      .finally(() => setLoadingSuggestions(false));
  }, []);

  useEffect(() => {
    if (activeTab === 'catalogue') {
      loadDiagnoses();
    } else {
      loadSuggestions();
    }
  }, [activeTab, loadDiagnoses, loadSuggestions]);

  const openCreateModal = () => {
    setEditingId(null);
    setCategoryAr('');
    setTitleAr('');
    setDescriptionAr('');
    setSupports([]);
    setLegalProcedures([]);
    setDirections([]);
    setDiagModalOpen(true);
  };

  const openEditModal = (diag: DiagnosisView) => {
    setEditingId(diag.id);
    setCategoryAr(diag.categoryAr);
    setTitleAr(diag.titleAr);
    setDescriptionAr(diag.descriptionAr ?? '');
    setSupports(
      diag.supports
        .filter((s) => s.origin === 'OFFICIAL')
        .map((s) => ({ key: s.key, titleAr: s.titleAr, bodyAr: s.bodyAr })),
    );
    setLegalProcedures(diag.legalProcedures ?? []);
    setDirections(diag.directions ?? []);
    setDiagModalOpen(true);
  };

  const handleSaveDiag = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDiag(true);
    setMsg(null);
    try {
      const payload: CreateDiagnosisInput = {
        categoryAr,
        titleAr,
        descriptionAr: descriptionAr || null,
        supports,
        legalProcedures,
        directions,
      };

      if (editingId) {
        await apiFetch(`/admin/diagnoses/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMsg({ type: 'ok', text: 'تم تحديث التشخيص وزيادة رقم الإصدار بنجاح.' });
      } else {
        await apiFetch('/admin/diagnoses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMsg({ type: 'ok', text: 'تم إنشاء التشخيص الرسمي بنجاح.' });
      }

      setDiagModalOpen(false);
      loadDiagnoses();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل حفظ التشخيص.',
        variant: 'destructive',
      });
    } finally {
      setSavingDiag(false);
    }
  };

  const handleArchiveDiag = async (id: number) => {
    if (!confirm('هل أنت متأكد من أرشفة هذا التشخيص؟')) return;
    try {
      await apiFetch(`/admin/diagnoses/${id}/archive`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تمت أرشفة التشخيص بنجاح.' });
      loadDiagnoses();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل أرشفة التشخيص.',
        variant: 'destructive',
      });
    }
  };

  const handleAcceptSuggestion = async (id: number) => {
    try {
      await apiFetch(`/admin/supports/${id}/accept`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تم قبول المقترح وإدراجه ضمن الدليل الرسمي وإشعار المستشار.' });
      loadSuggestions();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل قبول المقترح.',
        variant: 'destructive',
      });
    }
  };

  const handleDeclineSuggestion = async (id: number) => {
    if (!confirm('هل أنت متأكد من رفض هذا المقترح؟')) return;
    try {
      await apiFetch(`/admin/supports/${id}/decline`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تم رفض المقترح وإشعار المستشار.' });
      loadSuggestions();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل رفض المقترح.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">إدارة دليل التشخيصات ومقترحات الدعم</h1>
          <p className="text-sm text-muted-foreground mt-1">
            إدارة الدليل الرسمي للتشخيصات النفسية والتربوية ومراجعة مقترحات أساليب الدعم المقدمة من
            المستشارين
          </p>
        </div>
        {activeTab === 'catalogue' && (
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-md hover:bg-primary/90 transition"
          >
            + تشخيص رسمي جديد
          </button>
        )}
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

      {/* Tabs */}
      <div className="flex border-b gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('catalogue')}
          className={`pb-2 text-sm font-medium border-b-2 transition ${
            activeTab === 'catalogue'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          الدليل الرسمي للتشخيصات
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('suggestions')}
          className={`pb-2 text-sm font-medium border-b-2 transition flex items-center gap-2 ${
            activeTab === 'suggestions'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <span>مقترحات المستشارين</span>
          {suggestions.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-primary text-primary-foreground font-bold">
              {suggestions.length}
            </span>
          )}
        </button>
      </div>

      {/* Tab 1: Catalogue */}
      {activeTab === 'catalogue' && (
        <div className="space-y-4">
          {loading ? (
            <div className="p-12 text-center text-muted-foreground text-sm">
              جاري تحميل الدليل الرسمي...
            </div>
          ) : diagnoses.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground text-sm border border-dashed rounded-lg bg-card">
              لا توجد تشخيصات مسجلة حالياً.
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden bg-card">
              <table className="w-full text-right text-sm">
                <thead className="bg-muted text-muted-foreground font-medium border-b">
                  <tr>
                    <th className="p-3">الفئة</th>
                    <th className="p-3">عنوان التشخيص</th>
                    <th className="p-3">أساليب الدعم</th>
                    <th className="p-3">الإجراءات</th>
                    <th className="p-3">الإصدار</th>
                    <th className="p-3 text-left">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {diagnoses.map((d) => (
                    <tr key={d.id} className="hover:bg-muted/50 transition">
                      <td className="p-3 font-semibold text-xs">{d.categoryAr}</td>
                      <td className="p-3 font-medium">{d.titleAr}</td>
                      <td className="p-3 text-muted-foreground">{d.supports.length} أسلوب</td>
                      <td className="p-3 text-muted-foreground">
                        {d.legalProcedures.length} إجراء
                      </td>
                      <td className="p-3 font-mono">v{d.version}</td>
                      <td className="p-3 text-left">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/admin/diagnoses/${d.id}/rules`}
                            className="px-2.5 py-1 border rounded text-xs hover:bg-muted transition"
                          >
                            شروط الاقتراح
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditModal(d)}
                            className="px-2.5 py-1 border rounded text-xs hover:bg-muted transition"
                          >
                            تعديل
                          </button>
                          <button
                            type="button"
                            onClick={() => handleArchiveDiag(d.id)}
                            className="px-2.5 py-1 text-destructive hover:bg-destructive/10 rounded text-xs transition"
                          >
                            أرشفة
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Suggestions Queue */}
      {activeTab === 'suggestions' && (
        <div className="space-y-4">
          {loadingSuggestions ? (
            <div className="p-12 text-center text-muted-foreground text-sm">
              جاري تحميل المقترحات...
            </div>
          ) : suggestions.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground text-sm border border-dashed rounded-lg bg-card">
              لا توجد مقترحات معلقة حالياً.
            </div>
          ) : (
            <div className="space-y-3">
              {suggestions.map((sug) => (
                <div key={sug.id} className="p-5 border rounded-lg bg-card space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs text-muted-foreground">
                        مستشار #{sug.adviserId} | تاريخ الاقتراح:{' '}
                        {sug.suggestedAt
                          ? new Date(sug.suggestedAt).toLocaleDateString('ar-DZ')
                          : ''}
                      </span>
                      <h3 className="text-base font-bold mt-1">{sug.titleAr}</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAcceptSuggestion(sug.id)}
                        className="px-3 py-1.5 bg-emerald-600 text-white rounded-md text-xs font-medium hover:bg-emerald-700 transition"
                      >
                        قبول وإدراج في الدليل
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeclineSuggestion(sug.id)}
                        className="px-3 py-1.5 bg-rose-600 text-white rounded-md text-xs font-medium hover:bg-rose-700 transition"
                      >
                        رفض
                      </button>
                    </div>
                  </div>
                  <p className="text-sm bg-muted/30 p-3 rounded-md text-muted-foreground leading-relaxed">
                    {sug.bodyAr}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Diagnosis Modal */}
      {diagModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card border rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
            <div className="p-5 border-b flex items-center justify-between">
              <h3 className="text-lg font-bold">
                {editingId ? 'تعديل التشخيص الرسمي' : 'إنشاء تشخيص رسمي جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setDiagModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg px-2"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveDiag} className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium">فئة التشخيص:</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: صعوبات التعلم الخاصة"
                    value={categoryAr}
                    onChange={(e) => setCategoryAr(e.target.value)}
                    className="w-full mt-1 border rounded p-2 text-sm bg-background"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium">عنوان التشخيص:</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: عسر القراءة (الدسلكسيا)"
                    value={titleAr}
                    onChange={(e) => setTitleAr(e.target.value)}
                    className="w-full mt-1 border rounded p-2 text-sm bg-background"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium">الوصف والتعريف العلمي:</label>
                <textarea
                  rows={2}
                  placeholder="وصف مختصر للتشخيص ومعاييره..."
                  value={descriptionAr}
                  onChange={(e) => setDescriptionAr(e.target.value)}
                  className="w-full mt-1 border rounded p-2 text-sm bg-background"
                />
              </div>

              {/* Supports List */}
              <div className="border rounded-md p-3 space-y-2 bg-muted/20">
                <label className="text-xs font-bold">أساليب الدعم التربوي المعتمدة:</label>
                <div className="space-y-2">
                  {supports.map((s, idx) => (
                    <div
                      key={s.key}
                      className="flex items-start justify-between p-2 bg-card border rounded text-xs"
                    >
                      <div>
                        <span className="font-bold">{s.titleAr}</span>: {s.bodyAr}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSupports(supports.filter((_, i) => i !== idx))}
                        className="text-destructive hover:underline text-[11px] mr-2"
                      >
                        حذف
                      </button>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2 border-t">
                  <input
                    type="text"
                    placeholder="عنوان أسلوب الدعم..."
                    value={tempSupportTitle}
                    onChange={(e) => setTempSupportTitle(e.target.value)}
                    className="text-xs border rounded p-1.5 bg-background"
                  />
                  <input
                    type="text"
                    placeholder="تفاصيل وشرح الأسلوب..."
                    value={tempSupportBody}
                    onChange={(e) => setTempSupportBody(e.target.value)}
                    className="text-xs border rounded p-1.5 bg-background"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!tempSupportTitle || !tempSupportBody) return;
                      setSupports([
                        ...supports,
                        {
                          key: `sup-${Date.now()}`,
                          titleAr: tempSupportTitle,
                          bodyAr: tempSupportBody,
                        },
                      ]);
                      setTempSupportTitle('');
                      setTempSupportBody('');
                    }}
                    className="px-2 py-1 bg-muted border text-xs font-medium rounded hover:bg-muted/80"
                  >
                    + إضافة أسلوب
                  </button>
                </div>
              </div>

              {/* Legal Procedures */}
              <div className="border rounded-md p-3 space-y-2 bg-muted/20">
                <label className="text-xs font-bold">الإجراءات الإدارية والقانونية:</label>
                <div className="flex flex-wrap gap-2">
                  {legalProcedures.map((proc, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 bg-card border rounded text-xs flex items-center gap-1"
                    >
                      {proc}
                      <button
                        type="button"
                        onClick={() =>
                          setLegalProcedures(legalProcedures.filter((_, idx) => idx !== i))
                        }
                        className="text-destructive font-bold"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2 pt-1 border-t">
                  <input
                    type="text"
                    placeholder="إجراء جديد (مثال: إشعار ولي الأمر)..."
                    value={tempProc}
                    onChange={(e) => setTempProc(e.target.value)}
                    className="text-xs border rounded p-1.5 bg-background flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!tempProc) return;
                      setLegalProcedures([...legalProcedures, tempProc]);
                      setTempProc('');
                    }}
                    className="px-3 py-1 bg-muted border text-xs font-medium rounded hover:bg-muted/80"
                  >
                    + إضافة
                  </button>
                </div>
              </div>

              {/* Directions */}
              <div className="border rounded-md p-3 space-y-2 bg-muted/20">
                <label className="text-xs font-bold">التوجيهات والجهات الخارجية:</label>
                <div className="flex flex-wrap gap-2">
                  {directions.map((dir, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 bg-card border rounded text-xs flex items-center gap-1"
                    >
                      {dir}
                      <button
                        type="button"
                        onClick={() => setDirections(directions.filter((_, idx) => idx !== i))}
                        className="text-destructive font-bold"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2 pt-1 border-t">
                  <input
                    type="text"
                    placeholder="توجيه جديد (مثال: فحص الأرطفونيا)..."
                    value={tempDir}
                    onChange={(e) => setTempDir(e.target.value)}
                    className="text-xs border rounded p-1.5 bg-background flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!tempDir) return;
                      setDirections([...directions, tempDir]);
                      setTempDir('');
                    }}
                    className="px-3 py-1 bg-muted border text-xs font-medium rounded hover:bg-muted/80"
                  >
                    + إضافة
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setDiagModalOpen(false)}
                  className="px-4 py-2 border rounded-md text-sm hover:bg-muted transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingDiag}
                  className="px-5 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition"
                >
                  {savingDiag ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'إنشاء التشخيص'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
