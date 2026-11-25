'use client';

import React, { useEffect, useState } from 'react';
import type {
  InterviewView,
  InterviewOutcome,
  InterviewConductInput,
  InterviewActivityLogItem,
} from '@oriachad/shared';
import { OdooGroup, OdooSeparator } from '@/components/odoo/layout';
import { OdooBadgeSelect } from '@/components/odoo/inputs/OdooBadgeSelect';
import { OdooMany2ManyCheckboxes } from '@/components/odoo/inputs/OdooMany2ManyCheckboxes';
import { OdooTextarea } from '@/components/odoo/inputs/OdooTextarea';
import { OfflineCasework } from '@/lib/offline-casework';
import { interviewsService } from '@/services/interviews.service';

const OUTCOME_OPTIONS: Array<{ value: InterviewOutcome; label: string; color?: string }> = [
  { value: 'RESOLVED', label: 'معالجة ومغلقة', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { value: 'CONTINUE', label: 'متابعة', color: 'bg-blue-100 text-blue-800 border-blue-300' },
  { value: 'REFERRED', label: 'تحويل لجهة أخرى', color: 'bg-amber-100 text-amber-800 border-amber-300' },
];

export interface InterviewConductModalProps {
  open: boolean;
  onClose: () => void;
  interview: InterviewView;
  defaultSupportStudentIds?: string[];
  defaultSupportCounselorIds?: string[];
  defaultRequiredProcedureIds?: string[];
  defaultDirectionShedIds?: string[];
  initialNotes?: string;
  initialConfidentialNotes?: string;
  initialNextStep?: string;
  durationSeconds?: number;
  activityLogs?: InterviewActivityLogItem[];
  userId?: number;
  onSuccess: (updated: InterviewView) => void;
  onError?: (errText: string) => void;
}

export function InterviewConductModal({
  open,
  onClose,
  interview,
  defaultSupportStudentIds,
  defaultSupportCounselorIds,
  defaultRequiredProcedureIds,
  defaultDirectionShedIds,
  initialNotes,
  initialConfidentialNotes,
  initialNextStep,
  durationSeconds = 0,
  activityLogs = [],
  userId,
  onSuccess,
  onError,
}: InterviewConductModalProps) {
  const [outcome, setOutcome] = useState<InterviewOutcome>('RESOLVED');
  const [openNewInterview, setOpenNewInterview] = useState(false);
  const [supportStudentIds, setSupportStudentIds] = useState<string[]>([]);
  const [supportCounselorIds, setSupportCounselorIds] = useState<string[]>([]);
  const [requiredProcedureIds, setRequiredProcedureIds] = useState<string[]>([]);
  const [directionShedIds, setDirectionShedIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [confidential, setConfidential] = useState('');
  const [nextStep, setNextStep] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setOutcome('RESOLVED');
    setOpenNewInterview(false);
    setNotes(initialNotes !== undefined ? initialNotes : (interview.notes || ''));
    setConfidential(
      initialConfidentialNotes !== undefined
        ? initialConfidentialNotes
        : (interview.confidentialNotes || ''),
    );
    setNextStep(initialNextStep !== undefined ? initialNextStep : (interview.nextStep || ''));
    setSupportStudentIds(
      defaultSupportStudentIds ??
        (interview.selectedResourceIds?.supportStudentIds ?? []).map(String),
    );
    setSupportCounselorIds(
      defaultSupportCounselorIds ??
        (interview.selectedResourceIds?.supportCounselorIds ?? []).map(String),
    );
    setRequiredProcedureIds(
      defaultRequiredProcedureIds ??
        (interview.selectedResourceIds?.requiredProcedureIds ?? []).map(String),
    );
    setDirectionShedIds(
      defaultDirectionShedIds ??
        (interview.selectedResourceIds?.directionShedIds ?? []).map(String),
    );
  }, [
    open,
    interview.notes,
    interview.confidentialNotes,
    interview.nextStep,
    initialNotes,
    initialConfidentialNotes,
    initialNextStep,
    defaultSupportStudentIds,
    defaultSupportCounselorIds,
    defaultRequiredProcedureIds,
    defaultDirectionShedIds,
  ]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const body: InterviewConductInput = {
        tickedSupportKeys: [],
        selectedResourceIds: {
          supportStudentIds: supportStudentIds.map(Number),
          supportCounselorIds: supportCounselorIds.map(Number),
          requiredProcedureIds: requiredProcedureIds.map(Number),
          directionShedIds: directionShedIds.map(Number),
        },
        durationSeconds,
        activityLogs,
        notes: notes.trim() || null,
        confidentialNotes: confidential.trim() || null,
        outcome,
        nextStep: nextStep.trim() || null,
        ...(interview.attendance && interview.attendance.length > 0
          ? {
              attendance: interview.attendance.map((a) => ({
                studentId: a.studentId,
                present: a.present,
              })),
            }
          : {}),
      };

      const updated = await interviewsService.conduct(interview.id, body);

      if (openNewInterview) {
        try {
          await interviewsService.end(interview.id, { openNewInterview: true });
        } catch (cloneErr: unknown) {
          onSuccess(updated);
          onClose();
          onError?.(
            cloneErr instanceof Error
              ? `تم تسجيل الإنجاز لكن تعذّر برمجة مقابلة المتابعة: ${cloneErr.message}`
              : 'تم تسجيل الإنجاز لكن تعذّر برمجة مقابلة المتابعة.',
          );
          return;
        }
      }

      onSuccess(updated);
      onClose();
    } catch (err: unknown) {
      if (!navigator.onLine || err instanceof TypeError) {
        if (userId && (interview.studentId || interview.id)) {
          try {
            const store = new OfflineCasework(userId);
            await store.saveDraft({
              conductedAt: new Date().toISOString(),
              tickedSupportKeys: [],
              selectedResourceIds: {
                supportStudentIds: supportStudentIds.map(Number),
                supportCounselorIds: supportCounselorIds.map(Number),
                requiredProcedureIds: requiredProcedureIds.map(Number),
                directionShedIds: directionShedIds.map(Number),
              },
              durationSeconds,
              activityLogs,
              notes: notes.trim() || null,
              confidentialNotes: confidential.trim() || null,
              outcome,
              nextStep: nextStep.trim() || null,
              clientSubmissionId: crypto.randomUUID(),
              interviewId: interview.id,
              studentId: interview.studentId ?? undefined,
              savedAt: new Date().toISOString(),
              userId,
            });
            onSuccess(interview);
            onClose();
            onError?.('تم حفظ المسودة دون اتصال (غير مُرسَل). ستُرسل تلقائياً عند الاتصال بالشبكة.');
            return;
          } catch {
            /* ignore fallback to error */
          }
        }
      }
      setFormError(err instanceof Error ? err.message : 'فشل تسجيل إنجاز المقابلة.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-start">
        <div className="px-6 py-4 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
          <h2 className="text-lg font-bold text-slate-900">تسجيل إنجاز المقابلة</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-lg px-2 py-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
            title="إغلاق"
          >
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
              >
                {formError}
              </div>
            )}
            <OdooGroup title="تقييم المقابلة والنتيجة" colSpan={1}>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">النتيجة والقرار المتخذ</label>
                <OdooBadgeSelect
                  options={OUTCOME_OPTIONS}
                  value={outcome}
                  onChange={(val) => setOutcome(val as InterviewOutcome)}
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="conductOpenNew"
                  checked={openNewInterview}
                  onChange={(e) => setOpenNewInterview(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
                <label htmlFor="conductOpenNew" className="text-xs text-slate-700 cursor-pointer">
                  برمجة مقابلة متابعة لاحقة تلقائياً بعد الإنجاز
                </label>
              </div>
            </OdooGroup>

            {interview.diagnosisSnapshot && (
              <>
                <OdooSeparator />
                <OdooGroup title="تأكيد السندات والإجراءات المعتمدة" colSpan={1}>
                  {(interview.diagnosisSnapshot.supportStudents?.length ?? 0) > 0 && (
                    <div className="space-y-1.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                      <label className="block text-xs font-semibold text-slate-700">
                        دعامات التلميذ المنفذة
                      </label>
                      <OdooMany2ManyCheckboxes
                        options={interview.diagnosisSnapshot.supportStudents.map((s) => ({
                          value: String(s.id),
                          label: s.nameAr,
                        }))}
                        selectedValues={supportStudentIds}
                        onChange={setSupportStudentIds}
                      />
                    </div>
                  )}

                  {(interview.diagnosisSnapshot.supportCounselors?.length ?? 0) > 0 && (
                    <div className="space-y-1.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                      <label className="block text-xs font-semibold text-slate-700">
                        سندات المستشار المستعملة
                      </label>
                      <OdooMany2ManyCheckboxes
                        options={interview.diagnosisSnapshot.supportCounselors.map((c) => ({
                          value: String(c.id),
                          label: c.nameAr,
                        }))}
                        selectedValues={supportCounselorIds}
                        onChange={setSupportCounselorIds}
                      />
                    </div>
                  )}

                  {(interview.diagnosisSnapshot.requiredProcedures?.length ?? 0) > 0 && (
                    <div className="space-y-1.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                      <label className="block text-xs font-semibold text-slate-700">
                        الإجراءات المطلوبة المتخذة
                      </label>
                      <OdooMany2ManyCheckboxes
                        options={interview.diagnosisSnapshot.requiredProcedures.map((p) => ({
                          value: String(p.id),
                          label: p.nameAr,
                        }))}
                        selectedValues={requiredProcedureIds}
                        onChange={setRequiredProcedureIds}
                      />
                    </div>
                  )}

                  {(interview.diagnosisSnapshot.directionSheds?.length ?? 0) > 0 && (
                    <div className="space-y-1.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                      <label className="block text-xs font-semibold text-slate-700">
                        التوجيهات المعتمدة
                      </label>
                      <OdooMany2ManyCheckboxes
                        options={interview.diagnosisSnapshot.directionSheds.map((d) => ({
                          value: String(d.id),
                          label: d.nameAr,
                        }))}
                        selectedValues={directionShedIds}
                        onChange={setDirectionShedIds}
                      />
                    </div>
                  )}
                </OdooGroup>
              </>
            )}

            <OdooSeparator />

            <OdooGroup title="الملاحظات والتوصيات" colSpan={1}>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">ملاحظات</label>
                <OdooTextarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  onClear={() => setNotes('')}
                  placeholder="ملاحظات حول سير المقابلة والتفاعل..."
                />
              </div>

              <div className="rounded-xl border border-red-200 bg-red-50/70 p-3 space-y-1.5">
                <label className="block text-xs font-semibold text-red-800">ملاحظات سرية</label>
                <OdooTextarea
                  rows={2}
                  value={confidential}
                  onChange={(e) => setConfidential(e.target.value)}
                  onClear={() => setConfidential('')}
                  placeholder="هذه الملاحظات لا تظهر في التقارير المطبوعة…"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">الخطوة التالية</label>
                <OdooTextarea
                  rows={2}
                  value={nextStep}
                  onChange={(e) => setNextStep(e.target.value)}
                  onClear={() => setNextStep('')}
                  placeholder="الإجراء أو المتابعة القادمة..."
                />
              </div>
            </OdooGroup>
          </div>

          <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'جاري الحفظ…' : 'تسجيل الإنجاز'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
