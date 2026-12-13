'use client';

import {
  type AvailabilityPresetView,
  type AvailabilitySlot,
  formatClassCodeAr,
  type ReviewCardView,
  type StudentRow,
  Term,
} from '@oriachad/shared';
import { useState } from 'react';
import { reviewCardsService } from '@/services/review-cards.service';

const DEFAULT_SINGLE_SLOTS: AvailabilitySlot[] = [
  { dayOfWeek: 0, startTime: '17:00', endTime: '19:00' },
  { dayOfWeek: 2, startTime: '17:00', endTime: '19:00' },
  { dayOfWeek: 5, startTime: '09:00', endTime: '12:00' },
];

export function SingleGenerateDialog({
  open,
  onClose,
  students,
  presets,
  initialStudentId,
  referenceTerm,
  targetTerm,
  onSearchChange,
  onGenerated,
}: {
  open: boolean;
  onClose: () => void;
  students: StudentRow[];
  presets: AvailabilityPresetView[];
  initialStudentId?: string;
  referenceTerm: Term;
  targetTerm: Term;
  onSearchChange: (q: string) => void;
  onGenerated: (card: ReviewCardView) => Promise<void>;
}) {
  const [studentId, setStudentId] = useState(initialStudentId ?? '');
  const [presetId, setPresetId] = useState('');
  const [query, setQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!studentId) return;
    setError(null);
    setSubmitting(true);
    try {
      const created = await reviewCardsService.generateSingle({
        studentId: Number(studentId),
        referenceTerm,
        targetTerm,
        ...(presetId ? { presetId: Number(presetId) } : { availabilitySlots: DEFAULT_SINGLE_SLOTS }),
      });
      await onGenerated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر توليد البطاقة');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="توليد بطاقة مراجعة لتلميذ محدد"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-2xl border bg-background p-5 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold">توليد بطاقة لتلميذ محدد</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
          >
            إغلاق
          </button>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-medium">بحث عن تلميذ</span>
          <input
            type="search"
            placeholder="اكتب اسم التلميذ..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              onSearchChange(e.target.value);
            }}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
          />
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-medium">التلميذ</span>
          <select
            required
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
          >
            <option value="">اختر تلميذاً...</option>
            {students.map((st) => (
              <option key={st.id} value={st.id}>
                {st.fullName} {st.classCode ? `(${formatClassCodeAr(st.classCode)})` : ''}
              </option>
            ))}
          </select>
        </label>

        {presets.length > 0 && (
          <label className="block space-y-1 text-xs">
            <span className="font-medium">قالب الفراغ الأسبوعي</span>
            <select
              value={presetId}
              onChange={(e) => setPresetId(e.target.value)}
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
            >
              <option value="">القالب الافتراضي</option>
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameAr}
                </option>
              ))}
            </select>
          </label>
        )}

        {error && <p className="text-xs text-destructive">{error}</p>}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border px-3 py-1.5 text-xs"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={!studentId || submitting}
            className="rounded-lg bg-[#1E293B] px-4 py-1.5 text-xs font-medium text-white disabled:opacity-50"
          >
            {submitting ? 'جارٍ التوليد...' : 'توليد البطاقة'}
          </button>
        </div>
      </form>
    </div>
  );
}
