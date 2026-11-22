'use client';

import type { InterviewView, InterviewOutcome } from '@oriachad/shared';
import { OdooGroup, OdooSeparator } from '@/components/odoo/layout';
import { OdooBadgeSelect } from '@/components/odoo/inputs/OdooBadgeSelect';
import { OdooMany2ManyCheckboxes } from '@/components/odoo/inputs/OdooMany2ManyCheckboxes';
import { OdooTextarea } from '@/components/odoo/inputs/OdooTextarea';

const OUTCOME_OPTIONS: Array<{ value: InterviewOutcome; label: string; color?: string }> = [
  { value: 'RESOLVED', label: 'معالجة ومغلقة', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { value: 'CONTINUE', label: 'متابعة', color: 'bg-blue-100 text-blue-800 border-blue-300' },
  { value: 'REFERRED', label: 'تحويل لجهة أخرى', color: 'bg-amber-100 text-amber-800 border-amber-300' },
];

interface InterviewConductModalProps {
  open: boolean;
  onClose: () => void;
  interview: InterviewView;
  outcome: InterviewOutcome;
  setOutcome: (val: InterviewOutcome) => void;
  openNewInterview: boolean;
  setOpenNewInterview: (val: boolean) => void;
  supportStudentIds: string[];
  setSupportStudentIds: (val: string[]) => void;
  supportCounselorIds: string[];
  setSupportCounselorIds: (val: string[]) => void;
  requiredProcedureIds: string[];
  setRequiredProcedureIds: (val: string[]) => void;
  directionShedIds: string[];
  setDirectionShedIds: (val: string[]) => void;
  notes: string;
  setNotes: (val: string) => void;
  confidential: string;
  setConfidential: (val: string) => void;
  nextStep: string;
  setNextStep: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  submitting: boolean;
}

export function InterviewConductModal({
  open,
  onClose,
  interview,
  outcome,
  setOutcome,
  openNewInterview,
  setOpenNewInterview,
  supportStudentIds,
  setSupportStudentIds,
  supportCounselorIds,
  setSupportCounselorIds,
  requiredProcedureIds,
  setRequiredProcedureIds,
  directionShedIds,
  setDirectionShedIds,
  notes,
  setNotes,
  confidential,
  setConfidential,
  nextStep,
  setNextStep,
  onSubmit,
  submitting,
}: InterviewConductModalProps) {
  if (!open) return null;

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
        <form onSubmit={onSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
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
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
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
