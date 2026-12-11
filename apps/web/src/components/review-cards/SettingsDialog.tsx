'use client';

import type { ReviewCardSettings } from '@oriachad/shared';
import { useEffect, useState } from 'react';
import { reviewCardsService } from '@/services/review-cards.service';

export function SettingsDialog({
  open,
  onClose,
  settings,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  settings: ReviewCardSettings | null;
  onSaved: (next: ReviewCardSettings) => void;
}) {
  const [form, setForm] = useState<ReviewCardSettings | null>(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  if (!open || !form) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const updated = await reviewCardsService.updateSettings(form);
      onSaved(updated);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="إعدادات بطاقات المراجعة"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <form
        onSubmit={handleSave}
        className="w-full max-w-md space-y-4 rounded-xl border bg-background p-5 shadow-lg"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold">إعدادات التوزيع الزمني</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
          >
            إغلاق
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span>حصة المواد الأساسية (دقيقة)</span>
            <input
              type="number"
              min={15}
              max={240}
              value={form.primaryMinMinutes}
              onChange={(e) =>
                setForm({ ...form, primaryMinMinutes: Number(e.target.value) })
              }
              className="w-full rounded border bg-background px-2.5 py-1.5"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span>حصة المواد الثانوية 1 (دقيقة)</span>
            <input
              type="number"
              min={15}
              max={240}
              value={form.secondary1MinMinutes}
              onChange={(e) =>
                setForm({ ...form, secondary1MinMinutes: Number(e.target.value) })
              }
              className="w-full rounded border bg-background px-2.5 py-1.5"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span>حصة المواد الثانوية 2 (دقيقة)</span>
            <input
              type="number"
              min={15}
              max={240}
              value={form.secondary2MinMinutes}
              onChange={(e) =>
                setForm({ ...form, secondary2MinMinutes: Number(e.target.value) })
              }
              className="w-full rounded border bg-background px-2.5 py-1.5"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span>أقل مدة قبل الامتحان (أيام)</span>
            <input
              type="number"
              min={1}
              max={90}
              value={form.minDaysBeforeExam}
              onChange={(e) =>
                setForm({ ...form, minDaysBeforeExam: Number(e.target.value) })
              }
              className="w-full rounded border bg-background px-2.5 py-1.5"
            />
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span>رموز المواد المستثناة (مفصولة بفاصلة)</span>
          <input
            type="text"
            value={form.excludedSubjectCodes.join(', ')}
            onChange={(e) =>
              setForm({
                ...form,
                excludedSubjectCodes: e.target.value
                  .split(',')
                  .map((s) => s.trim().toUpperCase())
                  .filter(Boolean),
              })
            }
            className="w-full rounded border bg-background px-2.5 py-1.5"
          />
        </label>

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
            disabled={saving}
            className="rounded-md bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground"
          >
            {saving ? 'جارٍ الحفظ...' : 'حفظ'}
          </button>
        </div>
      </form>
    </div>
  );
}
