'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Lightbulb } from 'lucide-react';
import type {
  AdviserSupportDto,
  CreateDiagnosisInput,
  DiagnosisSupport,
  DiagnosisView,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';
import { OdooBreadcrumb, OdooSettingsPage, type OdooSettingsSection } from '@/components/odoo/layout';
import { OdooEmptyState } from '@/components/odoo/inputs';
import { OdooConfirmDialog, OdooTagColorEdit, type OdooTag } from '@/components/odoo/widgets';

export default function AdminDiagnosesPage() {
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

  // Archive & Decline Confirmations
  const [archiveConfirmId, setArchiveConfirmId] = useState<number | null>(null);
  const [declineConfirmId, setDeclineConfirmId] = useState<number | null>(null);

  // Tag color edit
  const [editingTag, setEditingTag] = useState<OdooTag | null>(null);
  const [categoryColors, setCategoryColors] = useState<Record<string, number>>({});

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
    loadDiagnoses();
    loadSuggestions();
  }, [loadDiagnoses, loadSuggestions]);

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
        .map((s) => ({ key: s.key, titleAr: s.titleAr, bodyAr: s.bodyAr ?? '' })),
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

  const handleArchiveDiag = async () => {
    if (!archiveConfirmId) return;
    try {
      await apiFetch(`/admin/diagnoses/${archiveConfirmId}/archive`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تمت أرشفة التشخيص بنجاح.' });
      setArchiveConfirmId(null);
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

  const handleDeclineSuggestion = async () => {
    if (!declineConfirmId) return;
    try {
      await apiFetch(`/admin/supports/${declineConfirmId}/decline`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تم رفض المقترح وإشعار المستشار.' });
      setDeclineConfirmId(null);
      loadSuggestions();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل رفض المقترح.',
        variant: 'destructive',
      });
    }
  };

  const catalogueContent = (
    <div className="space-y-4">
      <div className="flex items-center justify-between pb-2">
        <span className="text-xs text-muted-foreground">
          إجمالي التشخيصات الرسمية: <strong className="text-foreground tabular-nums">{diagnoses.length}</strong>
        </span>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
        >
          + تشخيص رسمي جديد
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">
          جاري تحميل الدليل الرسمي…
        </div>
      ) : diagnoses.length === 0 ? (
        <OdooEmptyState
          title="لا توجد تشخيصات مسجلة حالياً."
          description="يمكنك البدء بإنشاء تشخيص رسمي جديد للدليل."
          actionLabel="إنشاء تشخيص رسمي جديد"
          onAction={openCreateModal}
        />
      ) : (
        <div className="border border-border rounded-xl overflow-hidden bg-card shadow-2xs">
          <table className="w-full text-start text-sm">
            <thead className="bg-muted/50 text-muted-foreground font-semibold border-b border-border text-xs">
              <tr>
                <th className="p-3 text-start">الفئة</th>
                <th className="p-3 text-start">عنوان التشخيص</th>
                <th className="p-3 text-start">أساليب الدعم</th>
                <th className="p-3 text-start">الإجراءات القانونية</th>
                <th className="p-3 text-start">الإصدار</th>
                <th className="p-3 text-end">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {diagnoses.map((d) => (
                <tr key={d.id} className="hover:bg-muted/30 transition-colors">
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingTag({
                          id: d.categoryAr,
                          label: d.categoryAr,
                          color: categoryColors[d.categoryAr] ?? 1,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                      title="تعديل لون الفئة"
                    >
                      <span>{d.categoryAr}</span>
                      <span className="text-[10px] opacity-60">✎</span>
                    </button>
                  </td>
                  <td className="p-3 font-semibold text-foreground">{d.titleAr}</td>
                  <td className="p-3 text-muted-foreground text-xs">{d.supports.length} أسلوب</td>
                  <td className="p-3 text-muted-foreground text-xs">
                    {d.legalProcedures.length} إجراء
                  </td>
                  <td className="p-3 font-mono text-xs tabular-nums text-muted-foreground">v{d.version}</td>
                  <td className="p-3 text-end">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/admin/diagnoses/${d.id}/rules`}
                        className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-2.5 text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
                      >
                        شروط الاقتراح
                      </Link>
                      <button
                        type="button"
                        onClick={() => openEditModal(d)}
                        className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-2.5 text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={() => setArchiveConfirmId(d.id)}
                        className="inline-flex h-8 items-center justify-center rounded-md text-xs font-medium text-destructive hover:bg-destructive/10 px-2.5 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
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
  );

  const suggestionsContent = (
    <div className="space-y-4">
      {loadingSuggestions ? (
        <div className="p-12 text-center text-muted-foreground text-sm">
          جاري تحميل المقترحات…
        </div>
      ) : suggestions.length === 0 ? (
        <OdooEmptyState
          title="لا توجد مقترحات معلقة حالياً."
          description="عندما يقدم مستشارو التوجيه أساليب دعم وتدخلات جديدة، ستظهر هنا لمراجعتها واعتمادها."
        />
      ) : (
        <div className="space-y-3">
          {suggestions.map((sug) => (
            <div key={sug.id} className="p-5 border border-border rounded-xl bg-card space-y-3 shadow-2xs">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs text-muted-foreground">
                    مستشار #{sug.adviserId} · تاريخ الاقتراح:{' '}
                    {sug.suggestedAt ? new Date(sug.suggestedAt).toLocaleDateString('ar-DZ') : '—'}
                  </span>
                  <h3 className="text-base font-bold text-foreground mt-1">{sug.titleAr}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAcceptSuggestion(sug.id)}
                    className="inline-flex h-8 items-center justify-center rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    قبول وإدراج في الدليل
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeclineConfirmId(sug.id)}
                    className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    رفض المقترح
                  </button>
                </div>
              </div>
              {sug.bodyAr && (
                <p className="text-xs text-muted-foreground leading-relaxed bg-muted/40 p-3 rounded-lg border border-border">
                  {sug.bodyAr}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const sections: OdooSettingsSection[] = [
    {
      id: 'catalogue',
      title: 'الدليل الرسمي للتشخيصات',
      icon: <BookOpen className="h-4 w-4" />,
      content: catalogueContent,
    },
    {
      id: 'suggestions',
      title: `مقترحات المستشارين (${suggestions.length})`,
      icon: <Lightbulb className="h-4 w-4" />,
      content: suggestionsContent,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Breadcrumb Location Trail */}
      <OdooBreadcrumb
        items={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'دليل التشخيصات والدعامات' },
        ]}
      />

      <div className="px-1 space-y-1">
        <h1 className="text-2xl font-bold text-foreground">إدارة دليل التشخيصات ومقترحات الدعم</h1>
        <p className="text-sm text-muted-foreground">
          إدارة الدليل الرسمي للتشخيصات النفسية والتربوية ومراجعة مقترحات أساليب الدعم المقدمة من المستشارين.
        </p>
      </div>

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

      {/* 2. OdooSettingsPage Layout */}
      <OdooSettingsPage sections={sections} searchable={false} />

      {/* Tag Color Edit Popover */}
      {editingTag && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <OdooTagColorEdit
            tag={editingTag}
            isOpen={true}
            onClose={() => setEditingTag(null)}
            onUpdate={(tag) => {
              if (tag.color !== undefined) {
                setCategoryColors((prev) => ({ ...prev, [tag.label]: tag.color! }));
              }
              setEditingTag(null);
            }}
          />
        </div>
      )}

      {/* Archive Diagnosis Dialog */}
      <OdooConfirmDialog
        open={archiveConfirmId !== null}
        onOpenChange={(open) => !open && setArchiveConfirmId(null)}
        variant="danger"
        title="أرشفة التشخيص"
        description="هل أنت متأكد من رغبتك في أرشفة هذا التشخيص الرسمي؟"
        confirmLabel="تأكيد الأرشفة"
        onConfirm={handleArchiveDiag}
      />

      {/* Decline Suggestion Dialog */}
      <OdooConfirmDialog
        open={declineConfirmId !== null}
        onOpenChange={(open) => !open && setDeclineConfirmId(null)}
        variant="danger"
        title="رفض المقترح"
        description="هل أنت متأكد من رغبتك في رفض هذا المقترح؟ سيتم إشعار المستشار مقدم الاقتراح."
        confirmLabel="تأكيد الرفض"
        onConfirm={handleDeclineSuggestion}
      />

      {/* Create / Edit Diagnosis Modal */}
      {diagModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-background rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-border max-h-[90vh] overflow-y-auto space-y-4 text-start">
            <h2 className="text-lg font-bold text-foreground">
              {editingId ? 'تعديل التشخيص الرسمي' : 'إنشاء تشخيص رسمي جديد'}
            </h2>
            <form onSubmit={handleSaveDiag} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">الفئة الرئيسية</label>
                  <input
                    type="text"
                    required
                    value={categoryAr}
                    onChange={(e) => setCategoryAr(e.target.value)}
                    placeholder="مثال: صعوبات التعلم"
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">عنوان التشخيص</label>
                  <input
                    type="text"
                    required
                    value={titleAr}
                    onChange={(e) => setTitleAr(e.target.value)}
                    placeholder="مثال: صعوبة استيعاب الرياضيات"
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">الوصف التفصيلي (اختياري)</label>
                <textarea
                  rows={2}
                  value={descriptionAr}
                  onChange={(e) => setDescriptionAr(e.target.value)}
                  className="flex w-full rounded-md border border-input bg-background p-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              {/* Supports List */}
              <div className="space-y-2 border-t border-border pt-3">
                <label className="text-xs font-bold text-foreground">أساليب وتدابير الدعم المقترحة</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tempSupportTitle}
                    onChange={(e) => setTempSupportTitle(e.target.value)}
                    placeholder="عنوان الأسلوب أو الإجراء…"
                    className="flex h-8 flex-1 rounded-md border border-input bg-background px-3 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                  <input
                    type="text"
                    value={tempSupportBody}
                    onChange={(e) => setTempSupportBody(e.target.value)}
                    placeholder="التفاصيل…"
                    className="flex h-8 flex-1 rounded-md border border-input bg-background px-3 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!tempSupportTitle.trim()) return;
                      setSupports([
                        ...supports,
                        {
                          key: `sup-${Date.now()}`,
                          titleAr: tempSupportTitle.trim(),
                          bodyAr: tempSupportBody.trim() || '',
                        },
                      ]);
                      setTempSupportTitle('');
                      setTempSupportBody('');
                    }}
                    className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
                  >
                    + إضافة
                  </button>
                </div>
                {supports.length > 0 && (
                  <ul className="space-y-1 max-h-32 overflow-y-auto">
                    {supports.map((s, idx) => (
                      <li
                        key={idx}
                        className="flex items-center justify-between text-xs bg-muted/50 p-1.5 rounded-md border border-border"
                      >
                        <span>
                          <strong>{s.titleAr}</strong> {s.bodyAr ? `(${s.bodyAr})` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSupports(supports.filter((_, i) => i !== idx))}
                          className="text-destructive font-bold px-1"
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Legal Procedures */}
              <div className="space-y-2 border-t border-border pt-3">
                <label className="text-xs font-bold text-foreground">الإجراءات والتدابير القانونية</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tempProc}
                    onChange={(e) => setTempProc(e.target.value)}
                    placeholder="نص الإجراء القانوني…"
                    className="flex h-8 flex-1 rounded-md border border-input bg-background px-3 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!tempProc.trim()) return;
                      setLegalProcedures([...legalProcedures, tempProc.trim()]);
                      setTempProc('');
                    }}
                    className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
                  >
                    + إضافة
                  </button>
                </div>
                {legalProcedures.length > 0 && (
                  <ul className="space-y-1">
                    {legalProcedures.map((p, idx) => (
                      <li
                        key={idx}
                        className="flex items-center justify-between text-xs bg-muted/50 p-1.5 rounded-md border border-border"
                      >
                        <span>{p}</span>
                        <button
                          type="button"
                          onClick={() => setLegalProcedures(legalProcedures.filter((_, i) => i !== idx))}
                          className="text-destructive font-bold px-1"
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Directions */}
              <div className="space-y-2 border-t border-border pt-3">
                <label className="text-xs font-bold text-foreground">التوجيهات والإرشادات التربوية</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tempDir}
                    onChange={(e) => setTempDir(e.target.value)}
                    placeholder="التوجيه التربوي…"
                    className="flex h-8 flex-1 rounded-md border border-input bg-background px-3 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!tempDir.trim()) return;
                      setDirections([...directions, tempDir.trim()]);
                      setTempDir('');
                    }}
                    className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
                  >
                    + إضافة
                  </button>
                </div>
                {directions.length > 0 && (
                  <ul className="space-y-1">
                    {directions.map((d, idx) => (
                      <li
                        key={idx}
                        className="flex items-center justify-between text-xs bg-muted/50 p-1.5 rounded-md border border-border"
                      >
                        <span>{d}</span>
                        <button
                          type="button"
                          onClick={() => setDirections(directions.filter((_, i) => i !== idx))}
                          className="text-destructive font-bold px-1"
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setDiagModalOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-4 text-xs font-medium hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingDiag}
                  className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  {savingDiag ? 'جاري الحفظ…' : 'حفظ التشخيص'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
