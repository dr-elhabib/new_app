'use client';

import {
  type AvailabilityPresetView,
  type AvailabilitySlot,
  hasOverlappingSlots,
  timeToMinutes,
} from '@oriachad/shared';
import { AlertTriangle, BookmarkPlus, Clock, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { reviewCardsService } from '@/services/review-cards.service';

export interface EditableAvailabilityWindow extends AvailabilitySlot {
  uid: string;
}

const DAY_OPTIONS = [
  { value: 0, label: 'الأحد' },
  { value: 1, label: 'الاثنين' },
  { value: 2, label: 'الثلاثاء' },
  { value: 3, label: 'الأربعاء' },
  { value: 4, label: 'الخميس' },
  { value: 5, label: 'الجمعة' },
  { value: 6, label: 'السبت' },
];

export function validateEditableSlots(slots: EditableAvailabilityWindow[]): string | null {
  if (slots.length === 0) return 'يجب إضافة فترة فراغ واحدة على الأقل.';
  for (const sl of slots) {
    if (timeToMinutes(sl.endTime) <= timeToMinutes(sl.startTime)) {
      return 'وقت النهاية يجب أن يكون بعد وقت البداية في كل فترة.';
    }
  }
  if (hasOverlappingSlots(slots)) {
    return 'توجد فترتان متداخلتان في نفس اليوم، يرجى تعديل التوقيت.';
  }
  return null;
}

export function AvailabilitySlotsEditor({
  slots,
  onChange,
  presets = [],
  allowSavePreset = false,
  onPresetsChanged,
}: {
  slots: EditableAvailabilityWindow[];
  onChange: (next: EditableAvailabilityWindow[]) => void;
  presets?: AvailabilityPresetView[];
  allowSavePreset?: boolean;
  onPresetsChanged?: () => Promise<void>;
}) {
  const [presetName, setPresetName] = useState('');
  const [presetBusy, setPresetBusy] = useState(false);
  const [presetError, setPresetError] = useState<string | null>(null);

  const totalMinutes = slots.reduce((sum, sl) => {
    const diff = timeToMinutes(sl.endTime) - timeToMinutes(sl.startTime);
    return sum + (diff > 0 ? diff : 0);
  }, 0);
  const totalHoursLabel = (totalMinutes / 60).toFixed(1).replace(/\.0$/, '');
  const validationError = validateEditableSlots(slots);

  function applyPreset(presetId: string) {
    const found = presets.find((p) => String(p.id) === presetId);
    if (!found) return;
    onChange(found.slots.map((s, idx) => ({ ...s, uid: `preset-${found.id}-${idx}` })));
  }

  async function handleSavePreset() {
    if (!presetName.trim() || validationError) return;
    setPresetError(null);
    setPresetBusy(true);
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
      await onPresetsChanged?.();
    } catch (err) {
      setPresetError(err instanceof Error ? err.message : 'تعذر حفظ القالب');
    } finally {
      setPresetBusy(false);
    }
  }

  async function handleDeletePreset(id: number) {
    setPresetError(null);
    setPresetBusy(true);
    try {
      await reviewCardsService.deletePreset(id);
      await onPresetsChanged?.();
    } catch (err) {
      setPresetError(err instanceof Error ? err.message : 'تعذر حذف القالب');
    } finally {
      setPresetBusy(false);
    }
  }

  return (
    <div className="space-y-2.5">
      {presets.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-700">القوالب المحفوظة</span>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <div
                key={p.id}
                className="inline-flex items-center overflow-hidden rounded-full border border-slate-200 bg-slate-50 text-[11px]"
              >
                <button
                  type="button"
                  onClick={() => applyPreset(String(p.id))}
                  className="px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-200/70"
                >
                  {p.nameAr}
                </button>
                {allowSavePreset && (
                  <button
                    type="button"
                    disabled={presetBusy}
                    aria-label={`حذف قالب ${p.nameAr}`}
                    onClick={() => void handleDeletePreset(p.id)}
                    className="border-s border-slate-200 px-1.5 py-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="size-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-800">فترات الفراغ الأسبوعية</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            <Clock className="size-3" />
            {totalMinutes} د ({totalHoursLabel} ساعة)
          </span>
        </div>
        <button
          type="button"
          onClick={() =>
            onChange([
              ...slots,
              {
                uid: `slot-${Date.now()}-${slots.length}`,
                dayOfWeek: 6,
                startTime: '14:00',
                endTime: '16:00',
              },
            ])
          }
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          <Plus className="size-3.5" />
          إضافة فترة
        </button>
      </div>

      <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200/80 bg-slate-50/50 p-2">
        {slots.length === 0 ? (
          <p className="py-3 text-center text-xs text-slate-400">
            لا توجد فترات. اضغط «إضافة فترة» لإدراج أوقات المراجعة.
          </p>
        ) : (
          slots.map((sl) => {
            const diff = timeToMinutes(sl.endTime) - timeToMinutes(sl.startTime);
            const invalidRow = diff <= 0;
            return (
              <div
                key={sl.uid}
                className={`flex flex-wrap items-center gap-2 rounded-lg border bg-white p-1.5 text-xs ${
                  invalidRow ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200/80'
                }`}
              >
                <select
                  value={sl.dayOfWeek}
                  onChange={(e) =>
                    onChange(
                      slots.map((item) =>
                        item.uid === sl.uid
                          ? { ...item, dayOfWeek: Number(e.target.value) }
                          : item,
                      ),
                    )
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50/60 px-2 py-1 font-medium text-slate-800"
                >
                  {DAY_OPTIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>

                <div dir="ltr" className="flex items-center gap-1.5">
                  <input
                    type="time"
                    value={sl.startTime}
                    onChange={(e) =>
                      onChange(
                        slots.map((item) =>
                          item.uid === sl.uid ? { ...item, startTime: e.target.value } : item,
                        ),
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 tabular-nums"
                  />
                  <span className="text-slate-400">–</span>
                  <input
                    type="time"
                    value={sl.endTime}
                    onChange={(e) =>
                      onChange(
                        slots.map((item) =>
                          item.uid === sl.uid ? { ...item, endTime: e.target.value } : item,
                        ),
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 tabular-nums"
                  />
                </div>

                <span className="ms-auto rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-600">
                  {diff > 0 ? `${diff} د` : 'خطأ'}
                </span>

                <button
                  type="button"
                  aria-label="حذف الفترة"
                  onClick={() => onChange(slots.filter((item) => item.uid !== sl.uid))}
                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {validationError && (
        <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
          <AlertTriangle className="size-3.5 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {allowSavePreset && (
        <div className="flex items-center gap-2 pt-0.5">
          <input
            type="text"
            placeholder="احفظ هذه الفترات كقالب (مثلاً: نظام نصف داخلي)..."
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-1.5 text-xs focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            disabled={!presetName.trim() || Boolean(validationError) || presetBusy}
            onClick={() => void handleSavePreset()}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <BookmarkPlus className="size-3.5" />
            حفظ كقالب
          </button>
        </div>
      )}

      {presetError && <p className="text-xs text-destructive">{presetError}</p>}
    </div>
  );
}
