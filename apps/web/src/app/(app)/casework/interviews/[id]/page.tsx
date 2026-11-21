'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Play,
  CheckCircle,
  FileText,
  Calendar,
  Save,
  Printer,
  User,
  GraduationCap,
  Stethoscope,
  BookOpen,
  Compass,
  AlertTriangle,
} from 'lucide-react';
import type {
  InterviewView,
  InterviewConductInput,
  InterviewUpdateInput,
  InterviewExport,
  InterviewOutcome,
  SelectSupportsInput,
} from '@oriachad/shared';
import { formatClassCodeAr } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { escapeHtml } from '@/lib/escape-html';
import { useSession } from '@/lib/session';
import { OfflineCasework } from '@/lib/offline-casework';
import { SyncPill } from '@/components/casework/SyncPill';
import { PromptDialog } from '@/components/ui/prompt-dialog';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooSheet, type SheetTab } from '@/components/odoo/OdooSheet';
import { OdooGroup, OdooSeparator } from '@/components/odoo/layout';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import {
  OdooBadgeSelect,
  type OdooBadgeSelectOption,
  OdooMany2ManyCheckboxes,
  OdooTextarea,
} from '@/components/odoo/inputs';
import { SearchSelection } from '@/components/ui/form/search-selection';

const OUTCOME_OPTIONS: OdooBadgeSelectOption[] = [
  { value: 'RESOLVED', label: 'تم الحل' },
  { value: 'CONTINUE', label: 'متابعة' },
  { value: 'REFERRED', label: 'تحويل' },
];

const EDIT_OUTCOME_OPTIONS: OdooBadgeSelectOption[] = [
  { value: '', label: 'غير محددة' },
  { value: 'RESOLVED', label: 'تم الحل' },
  { value: 'CONTINUE', label: 'متابعة' },
  { value: 'REFERRED', label: 'تحويل' },
];

export default function InterviewDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams =
    params && typeof (params as unknown as Promise<{ id: string }>).then === 'function'
      ? use(params)
      : (params as unknown as { id: string });
  const interviewId = Number(resolvedParams.id);
  const { session } = useSession();

  const [interview, setInterview] = useState<InterviewView | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [followUpPromptOpen, setFollowUpPromptOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  // Tab 2 interactive support selection state
  const [tabSupportStudentIds, setTabSupportStudentIds] = useState<string[]>([]);
  const [tabSupportCounselorIds, setTabSupportCounselorIds] = useState<string[]>([]);
  const [tabRequiredProcedureIds, setTabRequiredProcedureIds] = useState<string[]>([]);
  const [tabDirectionShedIds, setTabDirectionShedIds] = useState<string[]>([]);
  const [savingSupports, setSavingSupports] = useState(false);

  // Tab 3 inline notes state
  const [inlineNotes, setInlineNotes] = useState('');
  const [inlineConfidential, setInlineConfidential] = useState('');
  const [inlineNextStep, setInlineNextStep] = useState('');
  const [savingInlineNotes, setSavingInlineNotes] = useState(false);

  // Conduct form
  const [conductOpen, setConductOpen] = useState(false);
  const [conductOutcome, setConductOutcome] = useState<InterviewOutcome>('RESOLVED');
  const [conductNotes, setConductNotes] = useState('');
  const [conductConfidential, setConductConfidential] = useState('');
  const [conductNextStep, setConductNextStep] = useState('');
  const [conductOpenNewInterview, setConductOpenNewInterview] = useState(false);
  const [conductTickedKeys, setConductTickedKeys] = useState<string[]>([]);
  const [conductSupportStudentIds, setConductSupportStudentIds] = useState<string[]>([]);
  const [conductSupportCounselorIds, setConductSupportCounselorIds] = useState<string[]>([]);
  const [conductRequiredProcedureIds, setConductRequiredProcedureIds] = useState<string[]>([]);
  const [conductDirectionShedIds, setConductDirectionShedIds] = useState<string[]>([]);
  const [conducting, setConducting] = useState(false);

  // Edit form
  const [editOpen, setEditOpen] = useState(false);
  const [editNotes, setEditNotes] = useState('');
  const [editConfidential, setEditConfidential] = useState('');
  const [editOutcome, setEditOutcome] = useState<InterviewOutcome | ''>('');
  const [editNextStep, setEditNextStep] = useState('');
  const [saving, setSaving] = useState(false);

  const syncResourceStates = (data: InterviewView) => {
    const studentIds = (data.selectedResourceIds?.supportStudentIds ?? []).map(String);
    const counselorIds = (data.selectedResourceIds?.supportCounselorIds ?? []).map(String);
    const procedureIds = (data.selectedResourceIds?.requiredProcedureIds ?? []).map(String);
    const directionIds = (data.selectedResourceIds?.directionShedIds ?? []).map(String);

    setConductSupportStudentIds(studentIds);
    setConductSupportCounselorIds(counselorIds);
    setConductRequiredProcedureIds(procedureIds);
    setConductDirectionShedIds(directionIds);

    setTabSupportStudentIds(studentIds);
    setTabSupportCounselorIds(counselorIds);
    setTabRequiredProcedureIds(procedureIds);
    setTabDirectionShedIds(directionIds);

    setInlineNotes(data.notes ?? '');
    setInlineConfidential(data.confidentialNotes ?? '');
    setInlineNextStep(data.nextStep ?? '');
  };

  const loadInterview = useCallback(() => {
    setLoading(true);
    apiFetch<InterviewView>(`/interviews/${interviewId}`)
      .then((data) => {
        setInterview(data);
        syncResourceStates(data);
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل بيانات المقابلة.',
        });
      })
      .finally(() => setLoading(false));
  }, [interviewId]);

  useEffect(() => {
    loadInterview();
  }, [loadInterview]);

  // Start interview action (Origin parity: doInterview)
  const handleStart = async () => {
    try {
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}/start`, {
        method: 'POST',
      });
      setInterview(updated);
      setMsg({ type: 'ok', text: 'تم بدء المقابلة بنجاح وهي الآن جارية.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل بدء المقابلة.',
      });
    }
  };

  // Save selected supports interactively (Origin parity: selectSupports)
  const handleSaveSupports = async () => {
    if (!interview?.diagnosisSnapshot?.id) return;
    setSavingSupports(true);
    setMsg(null);
    try {
      const payload: SelectSupportsInput = {
        diagnosisId: interview.diagnosisSnapshot.id,
        supportStudentIds: tabSupportStudentIds.map(Number),
        supportCounselorIds: tabSupportCounselorIds.map(Number),
        requiredProcedureIds: tabRequiredProcedureIds.map(Number),
        directionShedIds: tabDirectionShedIds.map(Number),
      };
      await apiFetch(`/interviews/${interviewId}/select-supports`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setInterview((prev) =>
        prev
          ? {
              ...prev,
              selectedResourceIds: {
                supportStudentIds: payload.supportStudentIds,
                supportCounselorIds: payload.supportCounselorIds,
                requiredProcedureIds: payload.requiredProcedureIds,
                directionShedIds: payload.directionShedIds,
              },
            }
          : prev,
      );
      setMsg({ type: 'ok', text: 'تم حفظ السندات والإجراءات المختارة بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ السندات والإجراءات.',
      });
    } finally {
      setSavingSupports(false);
    }
  };

  // Save inline notes (Origin parity: update-notes)
  const handleSaveInlineNotes = async () => {
    setSavingInlineNotes(true);
    setMsg(null);
    try {
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          notes: inlineNotes.trim() || null,
          confidentialNotes: inlineConfidential.trim() || null,
          nextStep: inlineNextStep.trim() || null,
        }),
      });
      setInterview(updated);
      setMsg({ type: 'ok', text: 'تم حفظ الملاحظات بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ الملاحظات.',
      });
    } finally {
      setSavingInlineNotes(false);
    }
  };

  const handleConduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setConducting(true);
    setMsg(null);
    try {
      const body: InterviewConductInput = {
        conductedAt: new Date().toISOString(),
        tickedSupportKeys: conductTickedKeys,
        selectedResourceIds: {
          supportStudentIds: conductSupportStudentIds.map(Number),
          supportCounselorIds: conductSupportCounselorIds.map(Number),
          requiredProcedureIds: conductRequiredProcedureIds.map(Number),
          directionShedIds: conductDirectionShedIds.map(Number),
        },
        notes: conductNotes.trim() || null,
        confidentialNotes: conductConfidential.trim() || null,
        outcome: conductOutcome,
        nextStep: conductNextStep.trim() || null,
      };
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}/conduct`, {
        method: 'POST',
        body: JSON.stringify(body),
      });

      if (conductOpenNewInterview) {
        try {
          await apiFetch(`/interviews/${interviewId}/end`, {
            method: 'POST',
            body: JSON.stringify({ openNewInterview: true }),
          });
        } catch {
          // ignore auto-clone secondary error
        }
      }

      setInterview(updated);
      syncResourceStates(updated);
      setConductOpen(false);
      setMsg({ type: 'ok', text: 'تم تسجيل إنجاز المقابلة بنجاح.' });
    } catch (err: unknown) {
      if (!navigator.onLine || err instanceof TypeError) {
        if (session?.user?.id && interview?.studentId) {
          try {
            const store = new OfflineCasework(session.user.id);
            await store.saveDraft({
              conductedAt: new Date().toISOString(),
              tickedSupportKeys: conductTickedKeys,
              notes: conductNotes.trim() || null,
              confidentialNotes: conductConfidential.trim() || null,
              outcome: conductOutcome,
              nextStep: conductNextStep.trim() || null,
              clientSubmissionId: crypto.randomUUID(),
              interviewId,
              studentId: interview.studentId,
              savedAt: new Date().toISOString(),
              userId: session.user.id,
            });
            setConductOpen(false);
            setMsg({
              type: 'ok',
              text: 'تم حفظ المسودة دون اتصال (غير مُرسَل). ستُرسل تلقائياً عند الاتصال بالشبكة.',
            });
            return;
          } catch {
            /* ignore fallback to error */
          }
        }
      }
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تسجيل إنجاز المقابلة.',
      });
    } finally {
      setConducting(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const body: InterviewUpdateInput = {
        notes: editNotes.trim() || null,
        confidentialNotes: editConfidential.trim() || null,
        outcome: editOutcome || null,
        nextStep: editNextStep.trim() || null,
      };
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      setInterview(updated);
      syncResourceStates(updated);
      setEditOpen(false);
      setMsg({ type: 'ok', text: 'تم حفظ التعديلات بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ التعديلات.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    try {
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}/cancel`, {
        method: 'POST',
      });
      setInterview(updated);
      setCancelConfirmOpen(false);
      setMsg({ type: 'ok', text: 'تم إلغاء المقابلة.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إلغاء المقابلة.',
      });
    }
  };

  const handlePrint = async () => {
    try {
      const data = await apiFetch<InterviewExport>(`/interviews/${interviewId}/print`);
      const printWindow = window.open('', '_blank');
      if (!printWindow) return;
      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8" />
          <title>طباعة المقابلة ${escapeHtml(data.formattedNumber ?? data.number)}</title>
          <style>
            body { font-family: 'Tajawal', 'Arial', sans-serif; margin: 2cm; direction: rtl; }
            h1 { font-size: 18px; border-bottom: 2px solid #333; padding-bottom: 8px; }
            .field { margin: 8px 0; }
            .label { font-weight: bold; color: #555; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; }
            th, td { border: 1px solid #ccc; padding: 6px 10px; text-align: right; }
            th { background: #f5f5f5; }
            @media print { body { margin: 1cm; } }
          </style>
        </head>
        <body>
          <h1>محضر المقابلة رقم ${escapeHtml(data.formattedNumber ?? data.number)}</h1>
          <div class="field"><span class="label">النوع:</span> ${data.kind === 'INDIVIDUAL' ? 'فردية' : 'جماعية'}</div>
          ${data.student ? `<div class="field"><span class="label">التلميذ:</span> ${escapeHtml(data.student.fullName)}</div>` : ''}
          ${data.conductedAt ? `<div class="field"><span class="label">تاريخ الإنجاز:</span> ${new Date(data.conductedAt).toLocaleDateString('ar-DZ')}</div>` : ''}
          ${data.diagnosisSnapshot ? `<div class="field"><span class="label">التشخيص:</span> ${escapeHtml(data.diagnosisSnapshot.titleAr)} (${escapeHtml(data.diagnosisSnapshot.categoryAr)})</div>` : ''}
          ${data.notes ? `<div class="field"><span class="label">الملاحظات:</span> ${escapeHtml(data.notes)}</div>` : ''}
          ${data.outcome ? `<div class="field"><span class="label">النتيجة:</span> ${data.outcome === 'RESOLVED' ? 'تم الحل' : data.outcome === 'CONTINUE' ? 'متابعة' : 'تحويل'}</div>` : ''}
          ${data.nextStep ? `<div class="field"><span class="label">الخطوة التالية:</span> ${escapeHtml(data.nextStep)}</div>` : ''}
          ${
            data.attendance && data.attendance.length > 0
              ? `
            <h2 style="margin-top:24px;font-size:15px;">سجل الحضور</h2>
            <table>
              <thead><tr><th>التلميذ</th><th>الحضور</th></tr></thead>
              <tbody>${data.attendance.map((a) => `<tr><td>${escapeHtml(a.fullName ?? a.studentId)}</td><td>${a.present ? 'حاضر' : 'غائب'}</td></tr>`).join('')}</tbody>
            </table>
          `
              : ''
          }
        </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذّر إعداد وثيقة الطباعة.',
      });
    }
  };

  const openEditForm = () => {
    if (!interview) return;
    setEditNotes(interview.notes ?? '');
    setEditConfidential(interview.confidentialNotes ?? '');
    setEditOutcome(interview.outcome ?? '');
    setEditNextStep(interview.nextStep ?? '');
    setEditOpen(true);
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-gray-500">جاري تحميل بيانات المقابلة…</div>;
  }

  if (!interview) {
    return (
      <div className="p-8 text-center">
        <p className="text-gray-500">المقابلة غير موجودة أو لا تملك صلاحية الوصول إليها.</p>
        <Link
          href="/casework/interviews"
          className="mt-4 inline-block text-sm text-emerald-600 hover:underline"
        >
          العودة لسجل المقابلات
        </Link>
      </div>
    );
  }

  const outcomeLabel = (o: string) =>
    o === 'RESOLVED' ? 'تم الحل' : o === 'CONTINUE' ? 'متابعة' : 'تحويل';

  const statusLabel =
    interview.status === 'DONE'
      ? 'منجزة'
      : interview.status === 'IN_PROGRESS'
        ? 'جارية'
        : interview.status === 'CANCELLED'
          ? 'ملغاة'
          : 'مبرمجة';

  const statusColor =
    interview.status === 'DONE'
      ? 'bg-emerald-100 text-emerald-800'
      : interview.status === 'IN_PROGRESS'
        ? 'bg-sky-100 text-sky-800'
        : interview.status === 'CANCELLED'
          ? 'bg-gray-100 text-gray-600'
          : 'bg-amber-100 text-amber-800';

  const ribbonConfig =
    interview.status === 'CANCELLED'
      ? { text: 'ملغاة', variant: 'danger' as const }
      : interview.status === 'IN_PROGRESS'
        ? { text: 'جارية', variant: 'info' as const }
        : interview.status === 'DONE'
          ? { text: 'منجزة', variant: 'success' as const }
          : undefined;

  // 3-Tab Workspace Setup (Matching Origin Project Details View)
  const notebookTabs: SheetTab[] = [
    {
      id: 'target',
      label: 'التلميذ / المجموعة',
      content: (
        <div className="space-y-4 pt-2">
          {interview.student ? (
            <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <User className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground">
                      {interview.student.fullName}
                    </h3>
                    <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                      {interview.student.classCode && (
                        <span className="inline-flex items-center gap-1 font-medium text-foreground">
                          <GraduationCap className="h-3.5 w-3.5" />
                          {formatClassCodeAr(interview.student.classCode)}
                        </span>
                      )}
                      <span>• المعرّف: #{interview.student.id}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/casework/cards/${interview.student.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition-colors"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    بطاقة التلميذ
                  </Link>
                  <Link
                    href={`/students/${interview.student.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                  >
                    الملف المدرسي
                  </Link>
                </div>
              </div>

              {interview.attendance && interview.attendance.length > 0 && (
                <div className="mt-4">
                  <h4 className="text-xs font-semibold text-muted-foreground mb-2">أعضاء الفوج الحاضرون</h4>
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {interview.attendance.map((a) => (
                      <div key={a.studentId} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="font-medium text-foreground">{a.fullName ?? `#${a.studentId}`}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            a.present ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {a.present ? 'حاضر' : 'غائب'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground text-sm">
              لا يوجد طالب أو فوج مسند لهذه المقابلة.
            </div>
          )}
        </div>
      ),
    },
    {
      id: 'supports',
      label: 'أعراض التشخيص والسندات الإرشادية',
      content: (
        <div className="space-y-5 pt-2">
          {interview.diagnosisSnapshot ? (
            <div className="space-y-4">
              {/* Diagnosis Header Card */}
              <div className="rounded-xl border border-border bg-muted/20 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-md bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-800 mb-1">
                      {interview.diagnosisSnapshot.categoryAr}
                    </span>
                    <h3 className="text-sm font-bold text-foreground">
                      مظهر التشخيص: {interview.diagnosisSnapshot.titleAr}
                    </h3>
                  </div>
                  {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      onClick={handleSaveSupports}
                      disabled={savingSupports}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingSupports ? 'جاري الحفظ…' : 'حفظ السندات المختارة'}
                    </button>
                  )}
                </div>
              </div>

              {/* 4 Interactive Support Groups with SearchSelection */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1. سندات التلميذ */}
                <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <div className="flex items-center gap-2 border-b border-border pb-2">
                    <BookOpen className="h-4 w-4 text-blue-600" />
                    <h4 className="text-xs font-bold text-foreground">سندات التلميذ</h4>
                    <span className="text-[10px] text-muted-foreground">
                      ({interview.diagnosisSnapshot.supportStudents?.length ?? 0})
                    </span>
                  </div>
                  {(interview.diagnosisSnapshot.supportStudents?.length ?? 0) > 0 ? (
                    <SearchSelection
                      mode="multiple"
                      variant="dropdown"
                      value={tabSupportStudentIds.map(Number)}
                      onChange={(newVals: (string | number)[]) => setTabSupportStudentIds(newVals.map(String))}
                      placeholder="ابحث واختر سندات التلميذ المعتمدة…"
                      searchPlaceholder="ابحث باسم السند..."
                      disabled={interview.status === 'DONE' || interview.status === 'CANCELLED'}
                      options={interview.diagnosisSnapshot.supportStudents.map((s) => ({
                        value: s.id,
                        label: s.nameAr,
                        badge: 'سند تلميذ',
                        badgeTone: 'blue',
                      }))}
                      emptyText="لا توجد سندات تلميذ مدرجة لهذا التشخيص"
                      noResultsText="لا توجد نتائج مطابقة للبحث"
                    />
                  ) : (
                    <p className="text-xs text-muted-foreground py-2">لا توجد سندات تلميذ مدرجة لهذا التشخيص.</p>
                  )}
                </div>

                {/* 2. سندات المستشار */}
                <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <div className="flex items-center gap-2 border-b border-border pb-2">
                    <User className="h-4 w-4 text-purple-600" />
                    <h4 className="text-xs font-bold text-foreground">سندات المستشار</h4>
                    <span className="text-[10px] text-muted-foreground">
                      ({interview.diagnosisSnapshot.supportCounselors?.length ?? 0})
                    </span>
                  </div>
                  {(interview.diagnosisSnapshot.supportCounselors?.length ?? 0) > 0 ? (
                    <SearchSelection
                      mode="multiple"
                      variant="dropdown"
                      value={tabSupportCounselorIds.map(Number)}
                      onChange={(newVals: (string | number)[]) => setTabSupportCounselorIds(newVals.map(String))}
                      placeholder="ابحث واختر سندات المستشار المعتمدة…"
                      searchPlaceholder="ابحث باسم السند أو الدليل..."
                      disabled={interview.status === 'DONE' || interview.status === 'CANCELLED'}
                      options={interview.diagnosisSnapshot.supportCounselors.map((s) => ({
                        value: s.id,
                        label: s.nameAr,
                        badge: 'سند مستشار',
                        badgeTone: 'purple',
                      }))}
                      emptyText="لا توجد سندات مستشار مدرجة لهذا التشخيص"
                      noResultsText="لا توجد نتائج مطابقة للبحث"
                    />
                  ) : (
                    <p className="text-xs text-muted-foreground py-2">لا توجد سندات مستشار مدرجة لهذا التشخيص.</p>
                  )}
                </div>

                {/* 3. الإجراءات المطلوبة */}
                <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <div className="flex items-center gap-2 border-b border-border pb-2">
                    <Stethoscope className="h-4 w-4 text-amber-600" />
                    <h4 className="text-xs font-bold text-foreground">الإجراءات المطلوبة</h4>
                    <span className="text-[10px] text-muted-foreground">
                      ({interview.diagnosisSnapshot.requiredProcedures?.length ?? 0})
                    </span>
                  </div>
                  {(interview.diagnosisSnapshot.requiredProcedures?.length ?? 0) > 0 ? (
                    <SearchSelection
                      mode="multiple"
                      variant="dropdown"
                      value={tabRequiredProcedureIds.map(Number)}
                      onChange={(newVals: (string | number)[]) => setTabRequiredProcedureIds(newVals.map(String))}
                      placeholder="ابحث واختر الإجراءات المتخذة…"
                      searchPlaceholder="ابحث في الإجراءات المطلوبة..."
                      disabled={interview.status === 'DONE' || interview.status === 'CANCELLED'}
                      options={interview.diagnosisSnapshot.requiredProcedures.map((p) => ({
                        value: p.id,
                        label: p.nameAr,
                        badge: 'إجراء',
                        badgeTone: 'amber',
                      }))}
                      emptyText="لا توجد إجراءات مطلوبة مدرجة لهذا التشخيص"
                      noResultsText="لا توجد نتائج مطابقة للبحث"
                    />
                  ) : (
                    <p className="text-xs text-muted-foreground py-2">لا توجد إجراءات مطلوبة مدرجة لهذا التشخيص.</p>
                  )}
                </div>

                {/* 4. التوجيهات الإرشادية */}
                <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <div className="flex items-center gap-2 border-b border-border pb-2">
                    <Compass className="h-4 w-4 text-emerald-600" />
                    <h4 className="text-xs font-bold text-foreground">التوجيهات الإرشادية</h4>
                    <span className="text-[10px] text-muted-foreground">
                      ({interview.diagnosisSnapshot.directionSheds?.length ?? 0})
                    </span>
                  </div>
                  {(interview.diagnosisSnapshot.directionSheds?.length ?? 0) > 0 ? (
                    <SearchSelection
                      mode="multiple"
                      variant="dropdown"
                      value={tabDirectionShedIds.map(Number)}
                      onChange={(newVals: (string | number)[]) => setTabDirectionShedIds(newVals.map(String))}
                      placeholder="ابحث واختر التوجيهات الإرشادية…"
                      searchPlaceholder="ابحث في التوجيهات..."
                      disabled={interview.status === 'DONE' || interview.status === 'CANCELLED'}
                      options={interview.diagnosisSnapshot.directionSheds.map((d) => ({
                        value: d.id,
                        label: d.nameAr,
                        badge: 'توجيه',
                        badgeTone: 'emerald',
                      }))}
                      emptyText="لا توجد توجيهات إرشادية مدرجة لهذا التشخيص"
                      noResultsText="لا توجد نتائج مطابقة للبحث"
                    />
                  ) : (
                    <p className="text-xs text-muted-foreground py-2">لا توجد توجيهات إرشادية مدرجة لهذا التشخيص.</p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground text-sm">
              لم يتم ربط تشخيص بهذه المقابلة.
            </div>
          )}
        </div>
      ),
    },
    {
      id: 'notes',
      label: 'الملاحظات والنتائج',
      content: (
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h4 className="text-xs font-bold text-foreground">ملاحظات المستشار وسير المقابلة</h4>
            {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
              <button
                type="button"
                onClick={handleSaveInlineNotes}
                disabled={savingInlineNotes}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {savingInlineNotes ? 'جاري الحفظ…' : 'حفظ الملاحظات'}
              </button>
            )}
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground">ملاحظات عامة</label>
              <OdooTextarea
                rows={4}
                value={inlineNotes}
                onChange={(e) => setInlineNotes(e.target.value)}
                disabled={interview.status === 'DONE' || interview.status === 'CANCELLED'}
                placeholder="أدخل الملاحظات والتوصيات الناتجة عن المقابلة..."
              />
            </div>

            <div className="rounded-lg border border-red-200 bg-red-50/70 p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-red-800 text-xs font-semibold">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>ملاحظات سرية (للمستشار فقط، لا تظهر في التقارير المطبوعة)</span>
              </div>
              <OdooTextarea
                rows={2}
                value={inlineConfidential}
                onChange={(e) => setInlineConfidential(e.target.value)}
                disabled={interview.status === 'DONE' || interview.status === 'CANCELLED'}
                placeholder="ملاحظات حساسة أو شخصية..."
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground">الخطوة التالية</label>
              <OdooTextarea
                rows={2}
                value={inlineNextStep}
                onChange={(e) => setInlineNextStep(e.target.value)}
                disabled={interview.status === 'DONE' || interview.status === 'CANCELLED'}
                placeholder="الإجراء القادم أو موعد الجلسة التالية..."
              />
            </div>

            <div className="pt-2">
              <p className="text-xs text-muted-foreground">
                يمكن للمستشار التوقيع إلكترونياً على محضر المقابلة في أسفل الصفحة.
              </p>
            </div>
          </div>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* 1. ControlPanel Header */}
      <ControlPanel
        breadcrumbs={[
          { label: 'المقابلات', href: '/casework/interviews' },
          { label: `المقابلة ${interview.formattedNumber ?? `#${interview.number}`}` },
        ]}
        primaryAction={
          interview.status === 'SCHEDULED'
            ? { label: 'بدء المقابلة', onClick: handleStart }
            : interview.status === 'IN_PROGRESS'
              ? { label: 'تسجيل الإنجاز', onClick: () => setConductOpen(true) }
              : undefined
        }
      />

      <OdooSheet
        ribbon={ribbonConfig}
        stages={[
          { id: 'SCHEDULED', label: 'مبرمجة' },
          { id: 'IN_PROGRESS', label: 'جارية' },
          { id: 'DONE', label: 'منجزة' },
          { id: 'CANCELLED', label: 'ملغاة' },
        ]}
        activeStageId={interview.status}
        onStageChange={(stageId) => {
          if (stageId === 'IN_PROGRESS' && interview.status === 'SCHEDULED') {
            handleStart();
          } else if (stageId === 'DONE' && (interview.status === 'SCHEDULED' || interview.status === 'IN_PROGRESS')) {
            setConductOpen(true);
          }
        }}
        tabs={notebookTabs}
        smartButtons={
          interview.studentId
            ? [
                {
                  id: 'student',
                  icon: Users,
                  value: interview.student?.fullName || 'التلميذ',
                  label: 'ملف التلميذ',
                  href: `/students/${interview.studentId}`,
                },
              ]
            : []
        }
      >
        {/* Header Summary */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
          <div>
            <h1 className="mt-1 text-2xl font-bold text-foreground">
              تنفيذ إجراء المقابلات الإرشادية رقم {interview.formattedNumber ?? `#${interview.number}`}
            </h1>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor}`}
              >
                {statusLabel}
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  interview.kind === 'INDIVIDUAL'
                    ? 'bg-blue-50 text-blue-700'
                    : 'bg-purple-50 text-purple-700'
                }`}
              >
                {interview.kind === 'INDIVIDUAL' ? 'فردية' : 'جماعية'}
              </span>
              <SyncPill onSynced={loadInterview} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {interview.followUpId ? (
              <Link
                href={`/casework/follow-ups/${interview.followUpId}`}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                عرض المتابعة
              </Link>
            ) : (
              interview.studentId && (
                <>
                  <button
                    type="button"
                    onClick={() => setFollowUpPromptOpen(true)}
                    className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    فتح متابعة
                  </button>
                  <PromptDialog
                    open={followUpPromptOpen}
                    onOpenChange={setFollowUpPromptOpen}
                    title="فتح متابعة"
                    fields={[{ name: 'titleAr', label: 'عنوان المتابعة', required: true }]}
                    onSubmit={async (values) => {
                      const titleAr = values.titleAr?.trim();
                      if (!titleAr) return;
                      try {
                        const fu = await apiFetch<{ id: number }>('/follow-ups', {
                          method: 'POST',
                          body: JSON.stringify({
                            studentId: interview.studentId,
                            titleAr,
                            fromInterviewId: interview.id,
                          }),
                        });
                        window.location.href = `/casework/follow-ups/${fu.id}`;
                      } catch (e: unknown) {
                        setMsg({
                          type: 'err',
                          text: e instanceof Error ? e.message : 'تعذّر فتح المتابعة.',
                        });
                      }
                    }}
                  />
                </>
              )
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <Printer className="h-4 w-4" />
              طباعة
            </button>

            {interview.status === 'SCHEDULED' && (
              <>
                <button
                  type="button"
                  onClick={handleStart}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
                >
                  <Play className="h-4 w-4" />
                  بدء المقابلة
                </button>
                <button
                  type="button"
                  onClick={() => setConductOpen(true)}
                  className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors"
                >
                  تسجيل الإنجاز
                </button>
                <button
                  type="button"
                  onClick={openEditForm}
                  className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  تعديل
                </button>
                <button
                  type="button"
                  onClick={() => setCancelConfirmOpen(true)}
                  className="rounded-md border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
                >
                  إلغاء
                </button>
              </>
            )}

            {interview.status === 'IN_PROGRESS' && (
              <>
                <button
                  type="button"
                  onClick={() => setConductOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
                >
                  <CheckCircle className="h-4 w-4" />
                  تسجيل الإنجاز
                </button>
                <button
                  type="button"
                  onClick={openEditForm}
                  className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  تعديل
                </button>
                <button
                  type="button"
                  onClick={() => setCancelConfirmOpen(true)}
                  className="rounded-md border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
                >
                  إلغاء
                </button>
              </>
            )}

            {interview.status === 'DONE' && (
              <button
                type="button"
                onClick={openEditForm}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                تعديل
              </button>
            )}
          </div>
        </div>

        {msg && (
          <div
            className={`rounded-lg p-4 text-sm ${
              msg.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            {msg.text}
          </div>
        )}

        {/* Top Metadata Cards (Origin Parity: Info Cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 pb-4">
          <div className="rounded-xl border border-border bg-card p-3 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700 shrink-0">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">تاريخ المقابلة</div>
              <div className="text-sm font-semibold text-foreground">
                {interview.conductedAt
                  ? new Date(interview.conductedAt).toLocaleDateString('ar-DZ')
                  : interview.scheduledAt
                    ? new Date(interview.scheduledAt).toLocaleDateString('ar-DZ')
                    : 'لم يحدد بعد'}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-3 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100 text-purple-700 shrink-0">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">التشخيص</div>
              <div className="text-sm font-semibold text-foreground truncate max-w-[200px]">
                {interview.diagnosisSnapshot?.titleAr || interview.diagnosisSnapshot?.categoryAr || 'غير محدد'}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-3 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 shrink-0">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">نوع المقابلة</div>
              <div className="text-sm font-semibold text-foreground">
                {interview.kind === 'INDIVIDUAL' ? 'فردية مع التلميذ' : 'جماعية مع الفوج'}
              </div>
            </div>
          </div>
        </div>

        {interview.parentId && (
          <div className="rounded-lg border border-border bg-muted/30 p-2.5 text-xs text-muted-foreground flex items-center gap-2">
            <span>متابعة للمقابلة السابقة:</span>
            <Link href={`/casework/interviews/${interview.parentId}`} className="font-semibold text-primary hover:underline">
              المقابلة #{interview.parentId}
            </Link>
          </div>
        )}
      </OdooSheet>

      {/* Cancellation Confirmation Dialog */}
      <OdooConfirmDialog
        open={cancelConfirmOpen}
        onOpenChange={setCancelConfirmOpen}
        variant="danger"
        title="إلغاء المقابلة"
        description="هل أنت متأكد من رغبتك في إلغاء هذه المقابلة؟ لن تتمكن من التراجع عن هذه الخطوة."
        confirmLabel="تأكيد الإلغاء"
        onConfirm={handleCancel}
      />

      {/* Conduct Modal */}
      {conductOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-foreground">تسجيل إنجاز المقابلة</h2>
              <button
                type="button"
                onClick={() => setConductOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleConduct} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
                <OdooGroup title="تقييم المقابلة والنتيجة" colSpan={1}>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">النتيجة</label>
                    <div>
                      <OdooBadgeSelect
                        options={OUTCOME_OPTIONS}
                        value={conductOutcome}
                        onChange={(val) => setConductOutcome(val as InterviewOutcome)}
                      />
                    </div>
                  </div>

                  {/* Origin parity: autoClone continuation checkbox */}
                  <div className="pt-2">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-foreground">
                      <input
                        type="checkbox"
                        checked={conductOpenNewInterview}
                        onChange={(e) => setConductOpenNewInterview(e.target.checked)}
                        className="rounded border-input text-primary focus:ring-ring"
                      />
                      <span>إنشاء مقابلة متابعة تلقائياً (تكرار / متابعة لاحقة)</span>
                    </label>
                  </div>
                </OdooGroup>

                {/* Resource & Support Sections if snapshot has any */}
                {interview.diagnosisSnapshot && (
                  ((interview.diagnosisSnapshot.supports?.length ?? 0) > 0 ||
                    (interview.diagnosisSnapshot.supportStudents?.length ?? 0) > 0 ||
                    (interview.diagnosisSnapshot.supportCounselors?.length ?? 0) > 0 ||
                    (interview.diagnosisSnapshot.requiredProcedures?.length ?? 0) > 0 ||
                    (interview.diagnosisSnapshot.directionSheds?.length ?? 0) > 0)
                ) && (
                  <>
                    <OdooSeparator />
                    <OdooGroup title="الدعامات والتدابير المعتمدة أثناء المقابلة" colSpan={2}>
                      {interview.diagnosisSnapshot.supports.length > 0 && (
                        <div className="space-y-1.5 col-span-full">
                          <label className="block text-xs font-semibold text-foreground">
                            الدعامات المنفذة
                          </label>
                          <OdooMany2ManyCheckboxes
                            options={interview.diagnosisSnapshot.supports.map((s) => ({
                              value: s.key,
                              label: s.titleAr,
                            }))}
                            selectedValues={conductTickedKeys}
                            onChange={setConductTickedKeys}
                          />
                        </div>
                      )}

                      {(interview.diagnosisSnapshot.supportStudents?.length ?? 0) > 0 && (
                        <div className="space-y-1.5 p-3 rounded-lg border border-border bg-card/50">
                          <label className="block text-xs font-semibold text-foreground">
                            دعامات التلميذ المنفذة
                          </label>
                          <OdooMany2ManyCheckboxes
                            options={interview.diagnosisSnapshot.supportStudents.map((s) => ({
                              value: String(s.id),
                              label: s.nameAr,
                            }))}
                            selectedValues={conductSupportStudentIds}
                            onChange={setConductSupportStudentIds}
                          />
                        </div>
                      )}

                      {(interview.diagnosisSnapshot.supportCounselors?.length ?? 0) > 0 && (
                        <div className="space-y-1.5 p-3 rounded-lg border border-border bg-card/50">
                          <label className="block text-xs font-semibold text-foreground">
                            دعامات المستشار المنفذة
                          </label>
                          <OdooMany2ManyCheckboxes
                            options={interview.diagnosisSnapshot.supportCounselors.map((s) => ({
                              value: String(s.id),
                              label: s.nameAr,
                            }))}
                            selectedValues={conductSupportCounselorIds}
                            onChange={setConductSupportCounselorIds}
                          />
                        </div>
                      )}

                      {(interview.diagnosisSnapshot.requiredProcedures?.length ?? 0) > 0 && (
                        <div className="space-y-1.5 p-3 rounded-lg border border-border bg-card/50">
                          <label className="block text-xs font-semibold text-foreground">
                            الإجراءات المطلوبة المتخذة
                          </label>
                          <OdooMany2ManyCheckboxes
                            options={interview.diagnosisSnapshot.requiredProcedures.map((p) => ({
                              value: String(p.id),
                              label: p.nameAr,
                            }))}
                            selectedValues={conductRequiredProcedureIds}
                            onChange={setConductRequiredProcedureIds}
                          />
                        </div>
                      )}

                      {(interview.diagnosisSnapshot.directionSheds?.length ?? 0) > 0 && (
                        <div className="space-y-1.5 p-3 rounded-lg border border-border bg-card/50">
                          <label className="block text-xs font-semibold text-foreground">
                            التوجيهات المعتمدة
                          </label>
                          <OdooMany2ManyCheckboxes
                            options={interview.diagnosisSnapshot.directionSheds.map((d) => ({
                              value: String(d.id),
                              label: d.nameAr,
                            }))}
                            selectedValues={conductDirectionShedIds}
                            onChange={setConductDirectionShedIds}
                          />
                        </div>
                      )}
                    </OdooGroup>
                  </>
                )}

                <OdooSeparator />

                <OdooGroup title="الملاحظات والتوصيات" colSpan={1}>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">ملاحظات</label>
                    <OdooTextarea
                      rows={3}
                      value={conductNotes}
                      onChange={(e) => setConductNotes(e.target.value)}
                      onClear={() => setConductNotes('')}
                      placeholder="ملاحظات حول سير المقابلة والتفاعل..."
                    />
                  </div>

                  <div className="rounded-lg border border-red-200 bg-red-50/70 p-3 space-y-1.5">
                    <label className="block text-xs font-semibold text-red-800">ملاحظات سرية</label>
                    <OdooTextarea
                      rows={2}
                      value={conductConfidential}
                      onChange={(e) => setConductConfidential(e.target.value)}
                      onClear={() => setConductConfidential('')}
                      placeholder="هذه الملاحظات لا تظهر في التقارير المطبوعة…"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">الخطوة التالية</label>
                    <OdooTextarea
                      rows={2}
                      value={conductNextStep}
                      onChange={(e) => setConductNextStep(e.target.value)}
                      onClear={() => setConductNextStep('')}
                      placeholder="الإجراء أو المتابعة القادمة..."
                    />
                  </div>
                </OdooGroup>
              </div>

              <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConductOpen(false)}
                  className="rounded-md border border-input bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={conducting}
                  className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors disabled:opacity-50"
                >
                  {conducting ? 'جاري الحفظ…' : 'تسجيل الإنجاز'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-foreground">تعديل المقابلة</h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleUpdate} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
                <OdooGroup title="تعديل بيانات المقابلة" colSpan={1}>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">النتيجة</label>
                    <div>
                      <OdooBadgeSelect
                        options={EDIT_OUTCOME_OPTIONS}
                        value={editOutcome}
                        onChange={(val) => setEditOutcome(val as InterviewOutcome | '')}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">ملاحظات</label>
                    <OdooTextarea
                      rows={3}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      onClear={() => setEditNotes('')}
                    />
                  </div>

                  <div className="rounded-lg border border-red-200 bg-red-50/70 p-3 space-y-1.5">
                    <label className="block text-xs font-semibold text-red-800">ملاحظات سرية</label>
                    <OdooTextarea
                      rows={2}
                      value={editConfidential}
                      onChange={(e) => setEditConfidential(e.target.value)}
                      onClear={() => setEditConfidential('')}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">الخطوة التالية</label>
                    <OdooTextarea
                      rows={2}
                      value={editNextStep}
                      onChange={(e) => setEditNextStep(e.target.value)}
                      onClear={() => setEditNextStep('')}
                    />
                  </div>
                </OdooGroup>
              </div>

              <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-md border border-input bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors disabled:opacity-50"
                >
                  {saving ? 'جاري الحفظ…' : 'حفظ التعديلات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
