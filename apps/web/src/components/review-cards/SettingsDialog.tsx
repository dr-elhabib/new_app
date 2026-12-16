'use client';

import type { ReviewCardSettings } from '@oriachad/shared';
import { AlertTriangle, RotateCcw, Settings, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { reviewCardsService } from '@/services/review-cards.service';

const DEFAULT_SETTINGS: ReviewCardSettings = {
  primaryMinMinutes: 90,
  secondary1MinMinutes: 60,
  secondary2MinMinutes: 45,
  primaryCoeffThreshold: 5,
  secondary1CoeffThreshold: 3,
  minDaysBeforeExam: 15,
  excludedSubjectCodes: ['SPORT', 'ART', 'TAM'],
};

const QUICK_EXCLUDABLE_SUBJECTS = [
  { code: 'SPORT', labelAr: 'التربية البدنية' },
  { code: 'ART', labelAr: 'التربية الفنية' },
  { code: 'TAM', labelAr: 'اللغة الأمازيغية' },
  { code: 'INFO', labelAr: 'المعلوماتية' },
];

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
  const [excludedInput, setExcludedInput] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && settings) {
      setForm(settings);
      setExcludedInput(settings.excludedSubjectCodes.join(', '));
      setError(null);
    }
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !form) return null;

  const currentCodes = excludedInput
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  function toggleQuickCode(code: string) {
    const next = currentCodes.includes(code)
      ? currentCodes.filter((c) => c !== code)
      : [...currentCodes, code];
    setExcludedInput(next.join(', '));
  }

  const thresholdError =
    form.primaryCoeffThreshold < form.secondary1CoeffThreshold
      ? 'عتبة المواد الأساسية يجب أن تكون أكبر أو تساوي عتبة الثانوية 1.'
      : null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form || thresholdError) return;
    setError(null);
    setSaving(true);
    try {
      const updated = await reviewCardsService.updateSettings({
        ...form,
        excludedSubjectCodes: currentCodes,
      });
      onSaved(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="إعدادات بطاقات المراجعة"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
    >
      <form
        onSubmit={handleSave}
        className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Settings className="size-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900">إعدادات التوزيع الزمني</h3>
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

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-700">حصة المواد الأساسية (دقيقة)</span>
            <input
              type="number"
              min={15}
              max={240}
              value={form.primaryMinMinutes}
              onChange={(e) =>
                setForm({ ...form, primaryMinMinutes: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 focus:bg-white focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-700">عتبة معامل الأساسية</span>
            <input
              type="number"
              min={1}
              max={20}
              value={form.primaryCoeffThreshold}
              onChange={(e) =>
                setForm({ ...form, primaryCoeffThreshold: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 focus:bg-white focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-700">حصة المواد الثانوية 1 (دقيقة)</span>
            <input
              type="number"
              min={15}
              max={240}
              value={form.secondary1MinMinutes}
              onChange={(e) =>
                setForm({ ...form, secondary1MinMinutes: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 focus:bg-white focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-700">عتبة معامل الثانوية 1</span>
            <input
              type="number"
              min={1}
              max={20}
              value={form.secondary1CoeffThreshold}
              onChange={(e) =>
                setForm({ ...form, secondary1CoeffThreshold: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 focus:bg-white focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-700">حصة المواد الثانوية 2 (دقيقة)</span>
            <input
              type="number"
              min={15}
              max={240}
              value={form.secondary2MinMinutes}
              onChange={(e) =>
                setForm({ ...form, secondary2MinMinutes: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 focus:bg-white focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-700">أقل مدة قبل الامتحان (أيام)</span>
            <input
              type="number"
              min={1}
              max={90}
              value={form.minDaysBeforeExam}
              onChange={(e) =>
                setForm({ ...form, minDaysBeforeExam: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 focus:bg-white focus:outline-none"
            />
          </label>
        </div>

        <div className="space-y-2 text-xs">
          <span className="font-medium text-slate-700">المواد المستثناة من التوزيع التلقائي</span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_EXCLUDABLE_SUBJECTS.map((subj) => {
              const active = currentCodes.includes(subj.code);
              return (
                <button
                  key={subj.code}
                  type="button"
                  onClick={() => toggleQuickCode(subj.code)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'border-slate-800 bg-slate-800 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {subj.labelAr}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={excludedInput}
            onChange={(e) => setExcludedInput(e.target.value)}
            placeholder="SPORT, ART, TAM"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-1.5 text-xs focus:bg-white focus:outline-none"
          />
        </div>

        {thresholdError && (
          <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
            <AlertTriangle className="size-3.5 shrink-0" />
            <span>{thresholdError}</span>
          </div>
        )}

        {error && <p className="text-xs text-destructive">{error}</p>}

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => {
              setForm(DEFAULT_SETTINGS);
              setExcludedInput(DEFAULT_SETTINGS.excludedSubjectCodes.join(', '));
            }}
            className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <RotateCcw className="size-3.5" />
            استعادة الافتراضي
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving || Boolean(thresholdError)}
              className="rounded-xl bg-[#1E293B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0F172A] disabled:opacity-50"
            >
              {saving ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
