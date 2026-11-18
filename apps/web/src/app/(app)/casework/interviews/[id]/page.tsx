'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Users } from 'lucide-react';
import type {
  InterviewView,
  InterviewConductInput,
  InterviewUpdateInput,
  InterviewExport,
  InterviewOutcome,
} from '@oriachad/shared';
import { formatClassCodeAr } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { escapeHtml } from '@/lib/escape-html';
import { useSession } from '@/lib/session';
import { OfflineCasework } from '@/lib/offline-casework';
import { SyncPill } from '@/components/casework/SyncPill';
import { PromptDialog } from '@/components/ui/prompt-dialog';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooSheet } from '@/components/odoo/OdooSheet';
import { OdooGroup, OdooSeparator } from '@/components/odoo/layout';
import { OdooConfirmDialog, OdooSignature } from '@/components/odoo/widgets';
import {
  OdooBadgeSelect,
  type OdooBadgeSelectOption,
  OdooMany2ManyCheckboxes,
  OdooTextarea,
} from '@/components/odoo/inputs';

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
  const [counselorSignature, setCounselorSignature] = useState<string | null>(null);

  // Conduct form
  const [conductOpen, setConductOpen] = useState(false);
  const [conductOutcome, setConductOutcome] = useState<InterviewOutcome>('RESOLVED');
  const [conductNotes, setConductNotes] = useState('');
  const [conductConfidential, setConductConfidential] = useState('');
  const [conductNextStep, setConductNextStep] = useState('');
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

  const loadInterview = useCallback(() => {
    setLoading(true);
    apiFetch<InterviewView>(`/interviews/${interviewId}`)
      .then((data) => {
        setInterview(data);
        if (data.selectedResourceIds) {
          setConductSupportStudentIds((data.selectedResourceIds.supportStudentIds ?? []).map(String));
          setConductSupportCounselorIds((data.selectedResourceIds.supportCounselorIds ?? []).map(String));
          setConductRequiredProcedureIds((data.selectedResourceIds.requiredProcedureIds ?? []).map(String));
          setConductDirectionShedIds((data.selectedResourceIds.directionShedIds ?? []).map(String));
        }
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
      setInterview(updated);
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
        text: err instanceof Error ? err.message : 'فشل تحميل بيانات الطباعة.',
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
    interview.status === 'DONE' ? 'منجزة' : interview.status === 'CANCELLED' ? 'ملغاة' : 'مبرمجة';
  const statusColor =
    interview.status === 'DONE'
      ? 'bg-emerald-100 text-emerald-800'
      : interview.status === 'CANCELLED'
        ? 'bg-gray-100 text-gray-600'
        : 'bg-amber-100 text-amber-800';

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
            ? { label: 'إجراء المقابلة', onClick: () => setConductOpen(true) }
            : undefined
        }
      />

      <OdooSheet
        ribbon={
          interview.status === 'CANCELLED'
            ? { text: 'ملغاة', variant: 'danger' }
            : undefined
        }
        stages={[
          { id: 'SCHEDULED', label: 'مبرمجة' },
          { id: 'CONDUCT', label: 'قيد الإجراء' },
          { id: 'DONE', label: 'منجزة' },
          { id: 'CANCELLED', label: 'ملغاة' },
        ]}
        activeStageId={
          interview.status === 'DONE'
            ? 'DONE'
            : interview.status === 'CANCELLED'
              ? 'CANCELLED'
              : conductOpen
                ? 'CONDUCT'
                : 'SCHEDULED'
        }
        onStageChange={(stageId) => {
          if (stageId === 'CONDUCT' && interview.status === 'SCHEDULED') setConductOpen(true);
        }}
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
              المقابلة رقم {interview.formattedNumber ?? `#${interview.number}`}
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
          <div className="flex gap-2">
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
              className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              طباعة
            </button>
            {interview.status === 'SCHEDULED' && (
              <>
                <button
                  type="button"
                  onClick={openEditForm}
                  className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  تعديل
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

        {/* Details Section inside OdooGroup */}
        <div className="space-y-6 pt-4">
          <OdooGroup title="معلومات المقابلة">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {interview.student && (
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">التلميذ المعني</dt>
                  <dd className="mt-1 text-sm text-foreground">
                    <Link
                      href={`/students/${interview.student.id}`}
                      className="text-primary hover:underline font-medium"
                    >
                      {interview.student.fullName}
                    </Link>
                    {interview.student.classCode && (
                      <span className="ms-2 text-xs text-muted-foreground">
                        ({formatClassCodeAr(interview.student.classCode)})
                      </span>
                    )}
                  </dd>
                </div>
              )}
              {interview.scheduledAt && (
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">تاريخ البرمجة</dt>
                  <dd className="mt-1 text-sm text-foreground tabular-nums">
                    {new Date(interview.scheduledAt).toLocaleString('ar-DZ')}
                  </dd>
                </div>
              )}
              {interview.conductedAt && (
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">تاريخ الإنجاز</dt>
                  <dd className="mt-1 text-sm text-foreground tabular-nums">
                    {new Date(interview.conductedAt).toLocaleString('ar-DZ')}
                  </dd>
                </div>
              )}
              {interview.outcome && (
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">النتيجة</dt>
                  <dd className="mt-1 text-sm text-foreground">{outcomeLabel(interview.outcome)}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs font-medium text-muted-foreground">تاريخ الإنشاء</dt>
                <dd className="mt-1 text-sm text-foreground tabular-nums">
                  {new Date(interview.createdAt).toLocaleString('ar-DZ')}
                </dd>
              </div>
            </dl>
          </OdooGroup>

          <OdooSeparator />

          {/* Diagnosis Snapshot */}
          {interview.diagnosisSnapshot && (
            <>
              <OdooGroup title="التشخيص المحدد">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {interview.diagnosisSnapshot.titleAr}
                  </p>
                  <p className="text-xs text-muted-foreground">{interview.diagnosisSnapshot.categoryAr}</p>
                </div>
                {interview.tickedSupportKeys.length > 0 &&
                  interview.diagnosisSnapshot.supports.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      <h3 className="text-xs font-medium text-foreground">الدعامات المحددة</h3>
                      <OdooMany2ManyCheckboxes
                        options={interview.diagnosisSnapshot.supports.map((s) => ({
                          value: s.key,
                          label: s.titleAr,
                        }))}
                        selectedValues={interview.tickedSupportKeys}
                        onChange={() => undefined}
                        disabled
                      />
                    </div>
                  )}

                {/* Selected Student Resources */}
                {interview.status === 'DONE' && (interview.selectedResourceIds?.supportStudentIds?.length ?? 0) > 0 && (
                  <div className="mt-3 space-y-1.5">
                    <h4 className="text-xs font-medium text-foreground">دعامات التلميذ المطبقة</h4>
                    <div className="space-y-1">
                      {interview.selectedResourceIds.supportStudentIds.map((id) => {
                        const res = interview.diagnosisSnapshot?.supportStudents?.find((s) => s.id === id);
                        return (
                          <div key={id} className="text-xs p-1.5 rounded bg-muted/40 border border-border">
                            {res ? res.nameAr : `مورد #${id}`}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Selected Counselor Resources */}
                {interview.status === 'DONE' && (interview.selectedResourceIds?.supportCounselorIds?.length ?? 0) > 0 && (
                  <div className="mt-3 space-y-1.5">
                    <h4 className="text-xs font-medium text-foreground">دعامات المستشار المطبقة</h4>
                    <div className="space-y-1">
                      {interview.selectedResourceIds.supportCounselorIds.map((id) => {
                        const res = interview.diagnosisSnapshot?.supportCounselors?.find((s) => s.id === id);
                        return (
                          <div key={id} className="text-xs p-1.5 rounded bg-muted/40 border border-border">
                            {res ? res.nameAr : `مورد #${id}`}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Selected Required Procedures */}
                {interview.status === 'DONE' && (interview.selectedResourceIds?.requiredProcedureIds?.length ?? 0) > 0 && (
                  <div className="mt-3 space-y-1.5">
                    <h4 className="text-xs font-medium text-foreground">الإجراءات المتخذة</h4>
                    <div className="space-y-1">
                      {interview.selectedResourceIds.requiredProcedureIds.map((id) => {
                        const res = interview.diagnosisSnapshot?.requiredProcedures?.find((p) => p.id === id);
                        return (
                          <div key={id} className="text-xs p-1.5 rounded bg-muted/40 border border-border">
                            {res ? res.nameAr : `إجراء #${id}`}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Selected Direction Sheds */}
                {interview.status === 'DONE' && (interview.selectedResourceIds?.directionShedIds?.length ?? 0) > 0 && (
                  <div className="mt-3 space-y-1.5">
                    <h4 className="text-xs font-medium text-foreground">التوجيهات المعتمدة</h4>
                    <div className="space-y-1">
                      {interview.selectedResourceIds.directionShedIds.map((id) => {
                        const res = interview.diagnosisSnapshot?.directionSheds?.find((d) => d.id === id);
                        return (
                          <div key={id} className="text-xs p-1.5 rounded bg-muted/40 border border-border">
                            {res ? res.nameAr : `توجيه #${id}`}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </OdooGroup>
              <OdooSeparator />
            </>
          )}

          {/* Notes */}
          {(interview.notes || interview.confidentialNotes) && (
            <>
              <OdooGroup title="الملاحظات">
                {interview.notes && (
                  <div>
                    <p className="whitespace-pre-wrap text-sm text-foreground">{interview.notes}</p>
                  </div>
                )}
                {interview.confidentialNotes && (
                  <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-4">
                    <h3 className="text-sm font-medium text-red-800">ملاحظات سرية</h3>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-red-700">
                      {interview.confidentialNotes}
                    </p>
                  </div>
                )}
              </OdooGroup>
              <OdooSeparator />
            </>
          )}

          {/* Next Step */}
          {interview.nextStep && (
            <>
              <OdooGroup title="الخطوة التالية">
                <p className="text-sm text-foreground">{interview.nextStep}</p>
              </OdooGroup>
              <OdooSeparator />
            </>
          )}

          {/* Attendance (group interviews) */}
          {interview.attendance && interview.attendance.length > 0 && (
            <>
              <OdooGroup title="سجل الحضور">
                <table className="min-w-full divide-y divide-border text-right text-sm">
                  <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2">التلميذ</th>
                      <th className="px-4 py-2">الحضور</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {interview.attendance.map((a) => (
                      <tr key={a.studentId}>
                        <td className="px-4 py-2 text-foreground">{a.fullName ?? `#${a.studentId}`}</td>
                        <td className="px-4 py-2">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                              a.present ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {a.present ? 'حاضر' : 'غائب'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </OdooGroup>
              <OdooSeparator />
            </>
          )}

          {/* Signature Pad */}
          <OdooGroup title="توقيع المشرف / المستشار">
            <OdooSignature
              value={counselorSignature}
              onChange={setCounselorSignature}
              readOnly={interview.status === 'DONE'}
            />
          </OdooGroup>
        </div>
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
