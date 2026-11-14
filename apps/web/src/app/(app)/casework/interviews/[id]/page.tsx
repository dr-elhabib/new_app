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
import { apiFetch } from '@/lib/api';
import { escapeHtml } from '@/lib/escape-html';
import { useSession } from '@/lib/session';
import { OfflineCasework } from '@/lib/offline-casework';
import { SyncPill } from '@/components/casework/SyncPill';
import { PromptDialog } from '@/components/ui/prompt-dialog';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooSheet } from '@/components/odoo/OdooSheet';

export default function InterviewDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const interviewId = Number(resolvedParams.id);
  const { session } = useSession();

  const [interview, setInterview] = useState<InterviewView | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [followUpPromptOpen, setFollowUpPromptOpen] = useState(false);

  // Conduct form
  const [conductOpen, setConductOpen] = useState(false);
  const [conductOutcome, setConductOutcome] = useState<InterviewOutcome>('RESOLVED');
  const [conductNotes, setConductNotes] = useState('');
  const [conductConfidential, setConductConfidential] = useState('');
  const [conductNextStep, setConductNextStep] = useState('');
  const [conductTickedKeys, setConductTickedKeys] = useState<string[]>([]);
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
      .then((data) => setInterview(data))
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
    if (!confirm('هل أنت متأكد من رغبتك في إلغاء هذه المقابلة؟')) return;
    try {
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}/cancel`, {
        method: 'POST',
      });
      setInterview(updated);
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
              className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              عرض المتابعة
            </Link>
          ) : (
            interview.studentId && (
              <>
                <button
                  type="button"
                  onClick={() => setFollowUpPromptOpen(true)}
                  className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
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
            onClick={handlePrint}
            className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            طباعة
          </button>
          {interview.status === 'SCHEDULED' && (
            <>
              <button
                onClick={openEditForm}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                تعديل
              </button>
              <button
                onClick={() => setConductOpen(true)}
                className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                تسجيل الإنجاز
              </button>
              <button
                onClick={handleCancel}
                className="rounded-md border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
              >
                إلغاء
              </button>
            </>
          )}
          {interview.status === 'DONE' && (
            <button
              onClick={openEditForm}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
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

      {/* Details Card */}
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">معلومات المقابلة</h2>
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {interview.student && (
            <div>
              <dt className="text-xs font-medium text-gray-500">التلميذ المعني</dt>
              <dd className="mt-1 text-sm text-gray-900">
                <Link
                  href={`/students/${interview.student.id}`}
                  className="text-emerald-600 hover:underline"
                >
                  {interview.student.fullName}
                </Link>
                {interview.student.classCode && (
                  <span className="ms-2 text-xs text-gray-400">
                    ({interview.student.classCode})
                  </span>
                )}
              </dd>
            </div>
          )}
          {interview.scheduledAt && (
            <div>
              <dt className="text-xs font-medium text-gray-500">تاريخ البرمجة</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {new Date(interview.scheduledAt).toLocaleString('ar-DZ')}
              </dd>
            </div>
          )}
          {interview.conductedAt && (
            <div>
              <dt className="text-xs font-medium text-gray-500">تاريخ الإنجاز</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {new Date(interview.conductedAt).toLocaleString('ar-DZ')}
              </dd>
            </div>
          )}
          {interview.outcome && (
            <div>
              <dt className="text-xs font-medium text-gray-500">النتيجة</dt>
              <dd className="mt-1 text-sm text-gray-900">{outcomeLabel(interview.outcome)}</dd>
            </div>
          )}
          <div>
            <dt className="text-xs font-medium text-gray-500">تاريخ الإنشاء</dt>
            <dd className="mt-1 text-sm text-gray-900">
              {new Date(interview.createdAt).toLocaleString('ar-DZ')}
            </dd>
          </div>
        </dl>
      </div>

      {/* Diagnosis Snapshot */}
      {interview.diagnosisSnapshot && (
        <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">التشخيص المحدد</h2>
          <div className="mt-3">
            <p className="text-sm font-medium text-gray-900">
              {interview.diagnosisSnapshot.titleAr}
            </p>
            <p className="text-xs text-gray-500">{interview.diagnosisSnapshot.categoryAr}</p>
          </div>
          {interview.tickedSupportKeys.length > 0 &&
            interview.diagnosisSnapshot.supports.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-medium text-gray-700">الدعامات المحددة</h3>
                <ul className="mt-2 space-y-1">
                  {interview.diagnosisSnapshot.supports
                    .filter((s) => interview.tickedSupportKeys.includes(s.key))
                    .map((s) => (
                      <li key={s.key} className="flex items-start gap-2 text-sm text-gray-700">
                        <span className="mt-0.5 text-emerald-500">&#10003;</span>
                        <span>{s.titleAr}</span>
                      </li>
                    ))}
                </ul>
              </div>
            )}
        </div>
      )}

      {/* Notes */}
      {(interview.notes || interview.confidentialNotes) && (
        <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">الملاحظات</h2>
          {interview.notes && (
            <div className="mt-3">
              <p className="whitespace-pre-wrap text-sm text-gray-700">{interview.notes}</p>
            </div>
          )}
          {interview.confidentialNotes && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4">
              <h3 className="text-sm font-medium text-red-800">ملاحظات سرية</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm text-red-700">
                {interview.confidentialNotes}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Next Step */}
      {interview.nextStep && (
        <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">الخطوة التالية</h2>
          <p className="mt-2 text-sm text-gray-700">{interview.nextStep}</p>
        </div>
      )}

      {/* Attendance (group interviews) */}
      {interview.attendance && interview.attendance.length > 0 && (
        <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">سجل الحضور</h2>
          <table className="mt-3 min-w-full divide-y divide-gray-200 text-right text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-2">التلميذ</th>
                <th className="px-4 py-2">الحضور</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {interview.attendance.map((a) => (
                <tr key={a.studentId}>
                  <td className="px-4 py-2 text-gray-900">{a.fullName ?? `#${a.studentId}`}</td>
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
        </div>
      )}
      </OdooSheet>

      {/* Conduct Modal */}
      {conductOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900">تسجيل إنجاز المقابلة</h2>
            <form onSubmit={handleConduct} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700">النتيجة</label>
                <select
                  value={conductOutcome}
                  onChange={(e) => setConductOutcome(e.target.value as InterviewOutcome)}
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="RESOLVED">تم الحل</option>
                  <option value="CONTINUE">متابعة</option>
                  <option value="REFERRED">تحويل</option>
                </select>
              </div>

              {interview.diagnosisSnapshot && interview.diagnosisSnapshot.supports.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-gray-700">
                    الدعامات المنفذة
                  </label>
                  <div className="mt-2 space-y-2">
                    {interview.diagnosisSnapshot.supports.map((s) => (
                      <label key={s.key} className="flex items-center gap-2 text-sm text-gray-700">
                        <input
                          type="checkbox"
                          checked={conductTickedKeys.includes(s.key)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setConductTickedKeys([...conductTickedKeys, s.key]);
                            } else {
                              setConductTickedKeys(conductTickedKeys.filter((k) => k !== s.key));
                            }
                          }}
                          className="rounded border-gray-300"
                        />
                        {s.titleAr}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-700">ملاحظات</label>
                <textarea
                  rows={3}
                  value={conductNotes}
                  onChange={(e) => setConductNotes(e.target.value)}
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                <label className="block text-xs font-medium text-red-800">ملاحظات سرية</label>
                <textarea
                  rows={2}
                  value={conductConfidential}
                  onChange={(e) => setConductConfidential(e.target.value)}
                  placeholder="هذه الملاحظات لا تظهر في التقارير المطبوعة..."
                  className="mt-1 w-full rounded-md border border-red-200 bg-white px-3 py-2 text-sm focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-400/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">الخطوة التالية</label>
                <input
                  type="text"
                  value={conductNextStep}
                  onChange={(e) => setConductNextStep(e.target.value)}
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConductOpen(false)}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={conducting}
                  className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900">تعديل المقابلة</h2>
            <form onSubmit={handleUpdate} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700">ملاحظات</label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                <label className="block text-xs font-medium text-red-800">ملاحظات سرية</label>
                <textarea
                  rows={2}
                  value={editConfidential}
                  onChange={(e) => setEditConfidential(e.target.value)}
                  className="mt-1 w-full rounded-md border border-red-200 bg-white px-3 py-2 text-sm focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-400/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">النتيجة</label>
                <select
                  value={editOutcome}
                  onChange={(e) => setEditOutcome(e.target.value as InterviewOutcome | '')}
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="">غير محددة</option>
                  <option value="RESOLVED">تم الحل</option>
                  <option value="CONTINUE">متابعة</option>
                  <option value="REFERRED">تحويل</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">الخطوة التالية</label>
                <input
                  type="text"
                  value={editNextStep}
                  onChange={(e) => setEditNextStep(e.target.value)}
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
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
