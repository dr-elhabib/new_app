'use client';

import { Save, Eye, EyeOff, Clock } from 'lucide-react';
import type { InterviewView } from '@oriachad/shared';
import { OdooTextarea } from '@/components/odoo/inputs/OdooTextarea';

interface InterviewNotesTabProps {
  interview: InterviewView;
  inlineNotes: string;
  setInlineNotes: React.Dispatch<React.SetStateAction<string>>;
  inlineConfidential: string;
  setInlineConfidential: React.Dispatch<React.SetStateAction<string>>;
  inlineNextStep: string;
  setInlineNextStep: React.Dispatch<React.SetStateAction<string>>;
  hideConfidential: boolean;
  setHideConfidential: (val: boolean) => void;
  onSaveInlineNotes: () => void;
  savingInlineNotes: boolean;
  quickChips: string[];
}

export function InterviewNotesTab({
  interview,
  inlineNotes,
  setInlineNotes,
  inlineConfidential,
  setInlineConfidential,
  inlineNextStep,
  setInlineNextStep,
  hideConfidential,
  setHideConfidential,
  onSaveInlineNotes,
  savingInlineNotes,
  quickChips,
}: InterviewNotesTabProps) {
  const isReadonly = interview.status === 'DONE' || interview.status === 'CANCELLED';
  const hasUnsavedChanges =
    !isReadonly &&
    ((inlineNotes ?? '') !== (interview.notes ?? '') ||
      (inlineConfidential ?? '') !== (interview.confidentialNotes ?? '') ||
      (inlineNextStep ?? '') !== (interview.nextStep ?? ''));

  return (
    <div className="p-6 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">ملاحظات المستشار وسير المقابلة</h3>
          <p className="text-xs text-slate-400">توثيق مجريات الجلسة والتوصيات والخطوات القادمة</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              hasUnsavedChanges
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            {hasUnsavedChanges ? '• توجد تغييرات غير محفوظة' : '• جميع التغييرات محفوظة'}
          </span>
          {!isReadonly && (
            <button
              type="button"
              onClick={onSaveInlineNotes}
              disabled={savingInlineNotes}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E435A] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#163345] transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
            >
              <Save className="size-3.5" />
              <span>{savingInlineNotes ? 'جاري الحفظ…' : 'حفظ الملاحظات'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Section 1: ملاحظات عامة */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 shadow-xs">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-slate-900">ملاحظات عامة</label>
        </div>

        {/* Quick Chips Bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          {quickChips.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={isReadonly}
              onClick={() => {
                if (isReadonly) return;
                setInlineNotes((prev) => (prev ? `${prev} • ${chip}` : chip));
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              + {chip}
            </button>
          ))}
        </div>

        <OdooTextarea
          rows={4}
          value={inlineNotes}
          onChange={(e) => setInlineNotes(e.target.value)}
          disabled={isReadonly}
          placeholder="أدخل الملاحظات والتوصيات الناتجة عن المقابلة..."
        />

        <div className="flex justify-end text-[10px] font-mono text-slate-400">
          {inlineNotes.length} حرف
        </div>
      </div>

      {/* Section 2: ملاحظات سرية */}
      <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4 space-y-2 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-xs font-bold text-red-800">ملاحظات سرية</h4>
            <p className="text-[10px] text-red-600">للمستشار فقط • لا تظهر في التقارير المطبوعة</p>
          </div>
          <button
            type="button"
            onClick={() => setHideConfidential(!hideConfidential)}
            className="text-xs font-semibold text-red-700 hover:underline flex items-center gap-1 cursor-pointer"
          >
            {hideConfidential ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
            <span>{hideConfidential ? 'إظهار النص' : 'إخفاء النص'}</span>
          </button>
        </div>

        {!hideConfidential && (
          <OdooTextarea
            rows={2}
            value={inlineConfidential}
            onChange={(e) => setInlineConfidential(e.target.value)}
            disabled={isReadonly}
            placeholder="ملاحظات حساسة أو شخصية..."
          />
        )}
      </div>

      {/* Section 3: الخطوة التالية */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 shadow-xs">
        <div className="flex items-center gap-2">
          <Clock className="size-4 text-emerald-600" />
          <label className="text-xs font-bold text-slate-900">الخطوة التالية</label>
        </div>
        <OdooTextarea
          rows={2}
          value={inlineNextStep}
          onChange={(e) => setInlineNextStep(e.target.value)}
          disabled={isReadonly}
          placeholder="الإجراء القادم أو موعد الجلسة التالية..."
        />
      </div>
    </div>
  );
}
