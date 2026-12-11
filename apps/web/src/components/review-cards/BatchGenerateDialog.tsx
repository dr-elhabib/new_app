'use client';

import {
  type AvailabilitySlot,
  type BatchGenerationResultView,
  type ClassRow,
  Term,
} from '@oriachad/shared';
import { useState } from 'react';
import { reviewCardsService } from '@/services/review-cards.service';

const DEFAULT_SLOTS: AvailabilitySlot[] = [
  { dayOfWeek: 0, startTime: '17:00', endTime: '19:00' },
  { dayOfWeek: 2, startTime: '17:00', endTime: '19:00' },
  { dayOfWeek: 4, startTime: '17:00', endTime: '19:00' },
  { dayOfWeek: 5, startTime: '09:00', endTime: '12:00' },
];

export function BatchGenerateDialog({
  open,
  onClose,
  classes,
  initialStudentIds,
  referenceTerm,
  targetTerm,
  onGenerated,
}: {
  open: boolean;
  onClose: () => void;
  classes: ClassRow[];
  initialStudentIds?: number[];
  referenceTerm: Term;
  targetTerm: Term;
  onGenerated: (result: BatchGenerationResultView) => Promise<void>;
}) {
  const [classId, setClassId] = useState<string>(classes[0] ? String(classes[0].id) : '');
  const [slots, setSlots] = useState<AvailabilitySlot[]>(DEFAULT_SLOTS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const hasPreselectedStudents = initialStudentIds !== undefined && initialStudentIds.length > 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await reviewCardsService.generateBatch({
        sourceType: hasPreselectedStudents ? 'ANALYSIS' : 'CLASS',
        ...(hasPreselectedStudents
          ? { studentIds: initialStudentIds }
          : { classId: Number(classId) }),
        referenceTerm,
        targetTerm,
        availabilitySlots: slots,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg space-y-4 rounded-xl border bg-background p-5 shadow-lg"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold">توليد جماعي لبطاقات المراجعة</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
          >
            إغلاق
          </button>
        </div>

        {hasPreselectedStudents ? (
          <p className="rounded-md bg-muted/60 p-3 text-xs">
            سيتم التوليد لعدد <strong>{initialStudentIds.length}</strong> تلميذاً محدداً من نتائج
            التحليل.
          </p>
        ) : (
          <div className="space-y-1">
            <label htmlFor="batch-class-select" className="text-xs font-medium">
              القسم المستهدف
            </label>
            <select
              id="batch-class-select"
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              required
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium">فترات الفراغ الأسبوعية الافتراضية</span>
            <button
              type="button"
              onClick={() =>
                setSlots((prev) => [
                  ...prev,
                  { dayOfWeek: 6, startTime: '14:00', endTime: '16:00' },
                ])
              }
              className="text-xs text-primary underline"
            >
              + إضافة فترة
            </button>
          </div>
          <div className="max-h-48 space-y-2 overflow-y-auto">
            {slots.map((sl, idx) => (
              <div key={idx} className="flex items-center gap-2 text-xs">
                <select
                  value={sl.dayOfWeek}
                  onChange={(e) =>
                    setSlots((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, dayOfWeek: Number(e.target.value) } : item,
                      ),
                    )
                  }
                  className="rounded border bg-background px-2 py-1"
                >
                  <option value={0}>الأحد</option>
                  <option value={1}>الاثنين</option>
                  <option value={2}>الثلاثاء</option>
                  <option value={3}>الأربعاء</option>
                  <option value={4}>الخميس</option>
                  <option value={5}>الجمعة</option>
                  <option value={6}>السبت</option>
                </select>
                <input
                  type="time"
                  value={sl.startTime}
                  onChange={(e) =>
                    setSlots((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, startTime: e.target.value } : item,
                      ),
                    )
                  }
                  className="rounded border bg-background px-2 py-1"
                />
                <span>←</span>
                <input
                  type="time"
                  value={sl.endTime}
                  onChange={(e) =>
                    setSlots((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, endTime: e.target.value } : item,
                      ),
                    )
                  }
                  className="rounded border bg-background px-2 py-1"
                />
                <button
                  type="button"
                  onClick={() => setSlots((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-destructive"
                >
                  حذف
                </button>
              </div>
            ))}
          </div>
        </div>

        {error && <p className="text-xs text-destructive">{error}</p>}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border px-3 py-1.5 text-xs"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={submitting || (!hasPreselectedStudents && !classId)}
            className="rounded-md bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            {submitting ? 'جارٍ التوليد...' : 'توليد البطاقات'}
          </button>
        </div>
      </form>
    </div>
  );
}
