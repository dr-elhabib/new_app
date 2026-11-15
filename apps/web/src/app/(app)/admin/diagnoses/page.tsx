'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Lightbulb } from 'lucide-react';
import type {
  AdviserSupportDto,
  CreateDiagnosisInput,
  DiagnosisSupport,
  DiagnosisView,
  DirectionShedDto,
  RequiredProcedureDto,
  SupportCounselorDto,
  SupportStudentDto,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';
import { OdooBreadcrumb, OdooGroup, OdooSeparator, OdooSettingsPage, type OdooSettingsSection } from '@/components/odoo/layout';
import { OdooEmptyState, OdooInput, OdooMany2ManyCheckboxes, OdooTextarea } from '@/components/odoo/inputs';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooConfirmDialog, OdooTagColorEdit, type OdooTag } from '@/components/odoo/widgets';

type DiagnosisListItem = Omit<DiagnosisView, 'id'> & { id: string };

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

  // Available resources for linking
  const [availableSupportStudents, setAvailableSupportStudents] = useState<SupportStudentDto[]>([]);
  const [availableSupportCounselors, setAvailableSupportCounselors] = useState<SupportCounselorDto[]>([]);
  const [availableRequiredProcedures, setAvailableRequiredProcedures] = useState<RequiredProcedureDto[]>([]);
  const [availableDirectionSheds, setAvailableDirectionSheds] = useState<DirectionShedDto[]>([]);

  // Selected resource IDs in modal
  const [selectedSupportStudentIds, setSelectedSupportStudentIds] = useState<string[]>([]);
  const [selectedSupportCounselorIds, setSelectedSupportCounselorIds] = useState<string[]>([]);
  const [selectedRequiredProcedureIds, setSelectedRequiredProcedureIds] = useState<string[]>([]);
  const [selectedDirectionShedIds, setSelectedDirectionShedIds] = useState<string[]>([]);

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

  const loadResources = useCallback(() => {
    Promise.all([
      apiFetch<SupportStudentDto[]>('/admin/support-students').catch(() => []),
      apiFetch<SupportCounselorDto[]>('/admin/support-counselors').catch(() => []),
      apiFetch<RequiredProcedureDto[]>('/admin/required-procedures').catch(() => []),
      apiFetch<DirectionShedDto[]>('/admin/direction-sheds').catch(() => []),
    ]).then(([ss, sc, rp, ds]) => {
      setAvailableSupportStudents(Array.isArray(ss) ? ss : []);
      setAvailableSupportCounselors(Array.isArray(sc) ? sc : []);
      setAvailableRequiredProcedures(Array.isArray(rp) ? rp : []);
      setAvailableDirectionSheds(Array.isArray(ds) ? ds : []);
    });
  }, []);

  useEffect(() => {
    loadDiagnoses();
    loadSuggestions();
    loadResources();
  }, [loadDiagnoses, loadSuggestions, loadResources]);

  const openCreateModal = () => {
    setEditingId(null);
    setCategoryAr('');
    setTitleAr('');
    setDescriptionAr('');
    setSupports([]);
    setLegalProcedures([]);
    setDirections([]);
    setSelectedSupportStudentIds([]);
    setSelectedSupportCounselorIds([]);
    setSelectedRequiredProcedureIds([]);
    setSelectedDirectionShedIds([]);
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
    setSelectedSupportStudentIds((diag.supportStudents ?? []).map((s) => String(s.id)));
    setSelectedSupportCounselorIds((diag.supportCounselors ?? []).map((s) => String(s.id)));
    setSelectedRequiredProcedureIds((diag.requiredProcedures ?? []).map((p) => String(p.id)));
    setSelectedDirectionShedIds((diag.directionSheds ?? []).map((d) => String(d.id)));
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

      let diagId = editingId;
      if (editingId) {
        await apiFetch(`/admin/diagnoses/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMsg({ type: 'ok', text: 'تم تحديث التشخيص وزيادة رقم الإصدار بنجاح.' });
      } else {
        const created = await apiFetch<DiagnosisView>('/admin/diagnoses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        diagId = created?.id;
        setMsg({ type: 'ok', text: 'تم إنشاء التشخيص الرسمي بنجاح.' });
      }

      if (diagId) {
        await Promise.all([
          apiFetch(`/admin/diagnoses/${diagId}/support-students`, {
            method: 'PUT',
            body: JSON.stringify({ ids: selectedSupportStudentIds.map(Number) }),
          }).catch(() => {}),
          apiFetch(`/admin/diagnoses/${diagId}/support-counselors`, {
            method: 'PUT',
            body: JSON.stringify({ ids: selectedSupportCounselorIds.map(Number) }),
          }).catch(() => {}),
          apiFetch(`/admin/diagnoses/${diagId}/required-procedures`, {
            method: 'PUT',
            body: JSON.stringify({ ids: selectedRequiredProcedureIds.map(Number) }),
          }).catch(() => {}),
          apiFetch(`/admin/diagnoses/${diagId}/direction-sheds`, {
            method: 'PUT',
            body: JSON.stringify({ ids: selectedDirectionShedIds.map(Number) }),
          }).catch(() => {}),
        ]);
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

  const diagColumns: OdooListColumn<DiagnosisListItem>[] = [
    {
      key: 'categoryAr',
      label: 'الفئة',
      sortable: true,
      render: (_val, d) => (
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
      ),
    },
    {
      key: 'titleAr',
      label: 'عنوان التشخيص',
      sortable: true,
      render: (_val, d) => <span className="font-semibold text-foreground">{d.titleAr}</span>,
    },
    {
      key: 'supports',
      label: 'أساليب الدعم',
      render: (_val, d) => (
        <span className="text-muted-foreground text-xs">{d.supports.length} أسلوب</span>
      ),
    },
    {
      key: 'legalProcedures',
      label: 'الإجراءات القانونية',
      render: (_val, d) => (
        <span className="text-muted-foreground text-xs">{d.legalProcedures.length} إجراء</span>
      ),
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
        <div className="flex items-center justify-end gap-2">
          <Link
            href={`/admin/diagnoses/${d.id}/rules`}
            className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-2.5 text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
          >
            شروط الاقتراح
          </Link>
          <button
            type="button"
            onClick={() => {
              const original = diagnoses.find((diag) => diag.id === Number(d.id));
              if (original) openEditModal(original);
            }}
            className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-2.5 text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
          >
            تعديل
          </button>
          <button
            type="button"
            onClick={() => setArchiveConfirmId(Number(d.id))}
            className="inline-flex h-8 items-center justify-center rounded-md text-xs font-medium text-destructive hover:bg-destructive/10 px-2.5 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            أرشفة
          </button>
        </div>
      ),
    },
  ];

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
        <OdooListView<DiagnosisListItem>
          columns={diagColumns}
          data={diagnoses.map((d) => ({ ...d, id: String(d.id) }))}
          emptyMessage="لا توجد تشخيصات مسجلة حالياً."
        />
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
          <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-foreground">
                {editingId ? 'تعديل التشخيص الرسمي' : 'إنشاء تشخيص رسمي جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setDiagModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveDiag} className="flex flex-col flex-1 overflow-hidden">
              <div className="px-6 py-5 space-y-5 overflow-y-auto flex-1">
                <OdooGroup title="المعلومات الأساسية للتشخيص" colSpan={2}>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">الفئة الرئيسية</label>
                  <OdooInput
                    type="text"
                    required
                    value={categoryAr}
                    onChange={(e) => setCategoryAr(e.target.value)}
                    onClear={() => setCategoryAr('')}
                    placeholder="مثال: صعوبات التعلم"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">عنوان التشخيص</label>
                  <OdooInput
                    type="text"
                    required
                    value={titleAr}
                    onChange={(e) => setTitleAr(e.target.value)}
                    onClear={() => setTitleAr('')}
                    placeholder="مثال: صعوبة استيعاب الرياضيات"
                  />
                </div>
                <div className="space-y-1.5 col-span-full">
                  <label className="text-xs font-semibold text-foreground">الوصف التفصيلي (اختياري)</label>
                  <OdooTextarea
                    rows={2}
                    value={descriptionAr}
                    onChange={(e) => setDescriptionAr(e.target.value)}
                    onClear={() => setDescriptionAr('')}
                    placeholder="الوصف التفصيلي لحالة التلميذ أو مؤشرات التشخيص..."
                  />
                </div>
              </OdooGroup>

              <OdooSeparator />

              {/* Supports List */}
              <OdooGroup title="تدابير وأساليب الدعم المقترحة" colSpan={1}>
                <div className="space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <OdooInput
                      type="text"
                      value={tempSupportTitle}
                      onChange={(e) => setTempSupportTitle(e.target.value)}
                      onClear={() => setTempSupportTitle('')}
                      placeholder="عنوان الأسلوب أو الإجراء…"
                      className="flex-1"
                    />
                    <OdooInput
                      type="text"
                      value={tempSupportBody}
                      onChange={(e) => setTempSupportBody(e.target.value)}
                      onClear={() => setTempSupportBody('')}
                      placeholder="التفاصيل وكيفية التطبيق…"
                      className="flex-1"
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
                      className="inline-flex h-9 shrink-0 items-center justify-center rounded-md border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
                    >
                      + إضافة
                    </button>
                  </div>
                  {supports.length > 0 && (
                    <ul className="space-y-1.5 max-h-36 overflow-y-auto">
                      {supports.map((s, idx) => (
                        <li
                          key={idx}
                          className="flex items-center justify-between text-xs bg-muted/40 p-2 rounded-md border border-border"
                        >
                          <span className="leading-tight">
                            <strong className="text-foreground">{s.titleAr}</strong>{' '}
                            {s.bodyAr && <span className="text-muted-foreground">({s.bodyAr})</span>}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSupports(supports.filter((_, i) => i !== idx))}
                            className="text-destructive hover:text-destructive/80 font-bold px-1.5 py-0.5 rounded"
                            title="حذف"
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </OdooGroup>

              <OdooSeparator />

              {/* Resource Linking Sections */}
              <OdooGroup title="الموارد والدعامات الملحقة" colSpan={2}>
                <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">دعامات التلميذ</span>
                    <span className="text-[11px] text-muted-foreground">
                      ({selectedSupportStudentIds.length} محددة)
                    </span>
                  </div>
                  {availableSupportStudents.length === 0 ? (
                    <p className="text-xs text-muted-foreground">لا توجد دعامات تلميذ متاحة في النظام.</p>
                  ) : (
                    <OdooMany2ManyCheckboxes
                      options={availableSupportStudents.map((s) => ({ value: String(s.id), label: s.nameAr }))}
                      selectedValues={selectedSupportStudentIds}
                      onChange={setSelectedSupportStudentIds}
                    />
                  )}
                </div>

                <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">دعامات المستشار</span>
                    <span className="text-[11px] text-muted-foreground">
                      ({selectedSupportCounselorIds.length} محددة)
                    </span>
                  </div>
                  {availableSupportCounselors.length === 0 ? (
                    <p className="text-xs text-muted-foreground">لا توجد دعامات مستشار متاحة في النظام.</p>
                  ) : (
                    <OdooMany2ManyCheckboxes
                      options={availableSupportCounselors.map((s) => ({ value: String(s.id), label: s.nameAr }))}
                      selectedValues={selectedSupportCounselorIds}
                      onChange={setSelectedSupportCounselorIds}
                    />
                  )}
                </div>

                <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">الإجراءات المطلوبة</span>
                    <span className="text-[11px] text-muted-foreground">
                      ({selectedRequiredProcedureIds.length} محددة)
                    </span>
                  </div>
                  {availableRequiredProcedures.length === 0 ? (
                    <p className="text-xs text-muted-foreground">لا توجد إجراءات متاحة في النظام.</p>
                  ) : (
                    <OdooMany2ManyCheckboxes
                      options={availableRequiredProcedures.map((p) => ({ value: String(p.id), label: p.nameAr }))}
                      selectedValues={selectedRequiredProcedureIds}
                      onChange={setSelectedRequiredProcedureIds}
                    />
                  )}
                </div>

                <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">التوجيهات</span>
                    <span className="text-[11px] text-muted-foreground">
                      ({selectedDirectionShedIds.length} محددة)
                    </span>
                  </div>
                  {availableDirectionSheds.length === 0 ? (
                    <p className="text-xs text-muted-foreground">لا توجد توجيهات متاحة في النظام.</p>
                  ) : (
                    <OdooMany2ManyCheckboxes
                      options={availableDirectionSheds.map((d) => ({ value: String(d.id), label: d.nameAr }))}
                      selectedValues={selectedDirectionShedIds}
                      onChange={setSelectedDirectionShedIds}
                    />
                  )}
                </div>
              </OdooGroup>

              <OdooSeparator />

              {/* Legal Procedures & Directions */}
              <OdooGroup title="الإجراءات القانونية والتوجيهات الإرشادية" colSpan={2}>
                {/* Legal Procedures */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-foreground">الإجراءات والتدابير القانونية</label>
                  <div className="flex gap-2">
                    <OdooInput
                      type="text"
                      value={tempProc}
                      onChange={(e) => setTempProc(e.target.value)}
                      onClear={() => setTempProc('')}
                      placeholder="نص الإجراء القانوني…"
                      className="flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!tempProc.trim()) return;
                        setLegalProcedures([...legalProcedures, tempProc.trim()]);
                        setTempProc('');
                      }}
                      className="inline-flex h-9 shrink-0 items-center justify-center rounded-md border border-input bg-card px-3 text-xs font-medium hover:bg-muted transition-colors"
                    >
                      + إضافة
                    </button>
                  </div>
                  {legalProcedures.length > 0 && (
                    <ul className="space-y-1">
                      {legalProcedures.map((p, idx) => (
                        <li
                          key={idx}
                          className="flex items-center justify-between text-xs bg-muted/40 p-1.5 rounded-md border border-border"
                        >
                          <span className="text-foreground">{p}</span>
                          <button
                            type="button"
                            onClick={() => setLegalProcedures(legalProcedures.filter((_, i) => i !== idx))}
                            className="text-destructive font-bold px-1"
                            title="حذف"
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Directions */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-foreground">التوجيهات والإرشادات التربوية</label>
                  <div className="flex gap-2">
                    <OdooInput
                      type="text"
                      value={tempDir}
                      onChange={(e) => setTempDir(e.target.value)}
                      onClear={() => setTempDir('')}
                      placeholder="التوجيه التربوي…"
                      className="flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!tempDir.trim()) return;
                        setDirections([...directions, tempDir.trim()]);
                        setTempDir('');
                      }}
                      className="inline-flex h-9 shrink-0 items-center justify-center rounded-md border border-input bg-card px-3 text-xs font-medium hover:bg-muted transition-colors"
                    >
                      + إضافة
                    </button>
                  </div>
                  {directions.length > 0 && (
                    <ul className="space-y-1">
                      {directions.map((d, idx) => (
                        <li
                          key={idx}
                          className="flex items-center justify-between text-xs bg-muted/40 p-1.5 rounded-md border border-border"
                        >
                          <span className="text-foreground">{d}</span>
                          <button
                            type="button"
                            onClick={() => setDirections(directions.filter((_, i) => i !== idx))}
                            className="text-destructive font-bold px-1"
                            title="حذف"
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </OdooGroup>

              </div>

              <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setDiagModalOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingDiag}
                  className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  {savingDiag ? 'جاري الحفظ…' : editingId ? 'حفظ التعديلات' : 'إنشاء التشخيص'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
