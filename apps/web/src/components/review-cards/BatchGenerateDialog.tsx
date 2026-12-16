'use client';

import {
  type AvailabilityPresetView,
  type BatchGenerationResultView,
  type ClassRow,
  formatClassCodeAr,
  Term,
} from '@oriachad/shared';
import { Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { reviewCardsService } from '@/services/review-cards.service';
import {
  AvailabilitySlotsEditor,
  type EditableAvailabilityWindow,
  validateEditableSlots,
} from './AvailabilitySlotsEditor';

const DEFAULT_SLOTS: EditableAvailabilityWindow[] = [
  { uid: 'w-0', dayOfWeek: 0, startTime: '17:00', endTime: '19:00' },
  { uid: 'w-2', dayOfWeek: 2, startTime: '17:00', endTime: '19:00' },
  { uid: 'w-4', dayOfWeek: 4, startTime: '17:00', endTime: '19:00' },
  { uid: 'w-5', dayOfWeek: 5, startTime: '09:00', endTime: '12:00' },
];

export function BatchGenerateDialog({
  open,
  onClose,
  classes,
  presets = [],
  initialStudentIds,
  referenceTerm,
  targetTerm,
  onGenerated,
  onPresetSaved,
}: {
  open: boolean;
  onClose: () => void;
  classes: ClassRow[];
  presets?: AvailabilityPresetView[];
  initialStudentIds?: number[];
  referenceTerm: Term;
  targetTerm: Term;
  onGenerated: (result: BatchGenerationResultView) => Promise<void>;
  onPresetSaved?: () => Promise<void>;
}) {
  const [classId, setClassId] = useState<string>('');
  const [slots, setSlots] = useState<EditableAvailabilityWindow[]>(DEFAULT_SLOTS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const hasPreselectedStudents = initialStudentIds !== undefined && initialStudentIds.length > 0;
  const effectiveClassId = classId || (classes[0] ? String(classes[0].id) : '');
  const slotError = validateEditableSlots(slots);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (slotError) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await reviewCardsService.generateBatch({
        sourceType: hasPreselectedStudents ? 'ANALYSIS' : 'CLASS',
        ...(hasPreselectedStudents
          ? { studentIds: initialStudentIds }
          : { classId: Number(effectiveClassId) }),
        referenceTerm,
        targetTerm,
        availabilitySlots: slots.map(({ dayOfWeek, startTime, endTime }) => ({
          dayOfWeek,
          startTime,
          endTime,
        })),
      });
      await onGenerated(res);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر توليد البطاقات');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="توليد جماعي لبطاقات المراجعة"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Sparkles className="size-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">توليد جماعي لبطاقات المراجعة</h3>
              <p className="text-[11px] text-slate-400">
                لا يتم استبدال البطاقات المعتمدة أو المُسلَّمة عند إعادة التوليد
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" />
          </button>
        </div>

        {hasPreselectedStudents ? (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
            سيتم التوليد لعدد <strong>{initialStudentIds.length}</strong> تلميذاً محدداً من نتائج
            التحليل.
          </p>
        ) : (
          <div className="space-y-1">
            <label htmlFor="batch-class-select" className="text-xs font-semibold text-slate-700">
              القسم المستهدف
            </label>
            <select
              id="batch-class-select"
              value={effectiveClassId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm focus:bg-white focus:outline-none"
              required
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {formatClassCodeAr(c.code)} ({c.headcount} تلميذ)
                </option>
              ))}
            </select>
          </div>
        )}

        <AvailabilitySlotsEditor
          slots={slots}
          onChange={setSlots}
          presets={presets}
          allowSavePreset
          onPresetsChanged={onPresetSaved}
        />

        {error && <p className="text-xs text-destructive">{error}</p>}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={
              submitting || Boolean(slotError) || (!hasPreselectedStudents && !effectiveClassId)
            }
            className="rounded-xl bg-[#1E293B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0F172A] disabled:opacity-50"
          >
            {submitting ? 'جارٍ التوليد...' : 'توليد البطاقات'}
          </button>
        </div>
      </form>
    </div>
  );
}
