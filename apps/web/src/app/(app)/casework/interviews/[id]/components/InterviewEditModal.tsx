'use client';

import type { InterviewOutcome } from '@oriachad/shared';
import { OdooGroup } from '@/components/odoo/layout';
import { OdooBadgeSelect } from '@/components/odoo/inputs/OdooBadgeSelect';
import { OdooTextarea } from '@/components/odoo/inputs/OdooTextarea';

const EDIT_OUTCOME_OPTIONS: Array<{ value: InterviewOutcome | ''; label: string }> = [
  { value: '', label: 'بدون نتيجة' },
  { value: 'RESOLVED', label: 'معالجة ومغلقة' },
  { value: 'CONTINUE', label: 'متابعة' },
  { value: 'REFERRED', label: 'تحويل لجهة أخرى' },
];

interface InterviewEditModalProps {
  open: boolean;
  onClose: () => void;
  outcome: InterviewOutcome | '';
  setOutcome: (val: InterviewOutcome | '') => void;
  notes: string;
  setNotes: (val: string) => void;
  confidential: string;
  setConfidential: (val: string) => void;
  nextStep: string;
  setNextStep: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  submitting: boolean;
}

export function InterviewEditModal({
  open,
  onClose,
  outcome,
  setOutcome,
  notes,
  setNotes,
  confidential,
  setConfidential,
  nextStep,
  setNextStep,
  onSubmit,
  submitting,
}: InterviewEditModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-start">
        <div className="px-6 py-4 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
          <h2 className="text-lg font-bold text-slate-900">تعديل المقابلة</h2>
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
            <OdooGroup title="تعديل بيانات المقابلة" colSpan={1}>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">النتيجة</label>
                <div>
                  <OdooBadgeSelect
                    options={EDIT_OUTCOME_OPTIONS}
                    value={outcome}
                    onChange={(val) => setOutcome(val as InterviewOutcome | '')}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">ملاحظات</label>
                <OdooTextarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  onClear={() => setNotes('')}
                />
              </div>

              <div className="rounded-xl border border-red-200 bg-red-50/70 p-3 space-y-1.5">
                <label className="block text-xs font-semibold text-red-800">ملاحظات سرية</label>
                <OdooTextarea
                  rows={2}
                  value={confidential}
                  onChange={(e) => setConfidential(e.target.value)}
                  onClear={() => setConfidential('')}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">الخطوة التالية</label>
                <OdooTextarea
                  rows={2}
                  value={nextStep}
                  onChange={(e) => setNextStep(e.target.value)}
                  onClear={() => setNextStep('')}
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
              {submitting ? 'جاري الحفظ…' : 'حفظ التعديلات'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
