'use client';

import {
  type AvailabilityPresetView,
  type AvailabilitySlot,
  type BatchGenerationResultView,
  type ClassRow,
  formatClassCodeAr,
  Term,
} from '@oriachad/shared';
import { useState } from 'react';
import { reviewCardsService } from '@/services/review-cards.service';

interface EditableWindow extends AvailabilitySlot {
  uid: string;
}

const DEFAULT_SLOTS: EditableWindow[] = [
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
  const [slots, setSlots] = useState<EditableWindow[]>(DEFAULT_SLOTS);
  const [presetName, setPresetName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const hasPreselectedStudents = initialStudentIds !== undefined && initialStudentIds.length > 0;
  const effectiveClassId = classId || (classes[0] ? String(classes[0].id) : '');

  function applyPreset(presetId: string) {
    const found = presets.find((p) => String(p.id) === presetId);
    if (!found) return;
    setSlots(found.slots.map((s, idx) => ({ ...s, uid: `p-${found.id}-${idx}` })));
  }

  async function handleSavePreset() {
    if (!presetName.trim()) return;
    setError(null);
    try {
      await reviewCardsService.createPreset({
        nameAr: presetName.trim(),
        isDefault: false,
        slots: slots.map(({ dayOfWeek, startTime, endTime }) => ({
          dayOfWeek,
          startTime,
          endTime,
        })),
      });
      setPresetName('');
      await onPresetSaved?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ القالب');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
              value={effectiveClassId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              required
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {formatClassCodeAr(c.code)}
                </option>
              ))}
            </select>
          </div>
        )}

        {presets.length > 0 && (
          <div className="space-y-1">
            <label htmlFor="batch-preset-select" className="text-xs font-medium">
              تحميل من قالب محفوظ
            </label>
            <select
              id="batch-preset-select"
              defaultValue=""
              onChange={(e) => applyPreset(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-1.5 text-xs"
            >
              <option value="">اختر قالباً...</option>
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameAr}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium">فترات الفراغ الأسبوعية</span>
            <button
              type="button"
              onClick={() =>
                setSlots((prev) => [
                  ...prev,
                  {
                    uid: `w-${Date.now()}-${prev.length}`,
                    dayOfWeek: 6,
                    startTime: '14:00',
                    endTime: '16:00',
                  },
                ])
              }
              className="text-xs text-primary underline"
            >
              + إضافة فترة
            </button>
          </div>
          <div className="max-h-48 space-y-2 overflow-y-auto">
            {slots.map((sl) => (
              <div key={sl.uid} className="flex items-center gap-2 text-xs">
                <select
                  value={sl.dayOfWeek}
                  onChange={(e) =>
                    setSlots((prev) =>
                      prev.map((item) =>
                        item.uid === sl.uid
                          ? { ...item, dayOfWeek: Number(e.target.value) }
                          : item,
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
                      prev.map((item) =>
                        item.uid === sl.uid ? { ...item, startTime: e.target.value } : item,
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
                      prev.map((item) =>
                        item.uid === sl.uid ? { ...item, endTime: e.target.value } : item,
                      ),
                    )
                  }
                  className="rounded border bg-background px-2 py-1"
                />
                <button
                  type="button"
                  onClick={() => setSlots((prev) => prev.filter((item) => item.uid !== sl.uid))}
                  className="text-destructive"
                >
                  حذف
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="اسم القالب لحفظه مستقبلاً..."
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            className="flex-1 rounded border bg-background px-2.5 py-1 text-xs"
          />
          <button
            type="button"
            disabled={!presetName.trim()}
            onClick={() => void handleSavePreset()}
            className="rounded border px-2.5 py-1 text-xs hover:bg-muted disabled:opacity-50"
          >
            حفظ كقالب
          </button>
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
            disabled={submitting || (!hasPreselectedStudents && !effectiveClassId)}
            className="rounded-md bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            {submitting ? 'جارٍ التوليد...' : 'توليد البطاقات'}
          </button>
        </div>
      </form>
    </div>
  );
}
