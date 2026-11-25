'use client';

import { useEffect, useState } from 'react';
import { PERIOD_TIMES, type ProgramItemView, type PutWeekSlotInput } from '@oriachad/shared';
import { programService } from '@/services/program.service';
import { DAYS_AR, PERIODS } from '../../program-constants';

export interface WeekSlotModalProps {
  open: boolean;
  day: number;
  period: number;
  onClose: () => void;
  onSave: (day: number, period: number, input: PutWeekSlotInput) => Promise<boolean>;
}

export function WeekSlotModal({ open, day, period, onClose, onSave }: WeekSlotModalProps) {
  const [selectedDay, setSelectedDay] = useState(day);
  const [selectedPeriod, setSelectedPeriod] = useState(period);
  const [mode, setMode] = useState<'program' | 'custom'>('program');
  const [items, setItems] = useState<ProgramItemView[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [selectedId, setSelectedId] = useState<string>('');
  const [titleAr, setTitleAr] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setSelectedDay(day);
    setSelectedPeriod(period);
    setError(null);
    setSelectedId('');
    setTitleAr('');
    setNote('');
    setLoadingItems(true);
    programService
      .yearItems()
      .then((all) => {
        if (!cancelled) {
          const openItems = all.filter((i) => i.status === 'PLANNED' || i.status === 'IN_PROGRESS');
          setItems(openItems);
          setMode(openItems.length > 0 ? 'program' : 'custom');
        }
      })
      .catch(() => {
        if (!cancelled) setMode('custom');
      })
      .finally(() => {
        if (!cancelled) setLoadingItems(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    let payload: PutWeekSlotInput;
    if (mode === 'program') {
      const id = Number(selectedId);
      if (!id) {
        setError('يرجى اختيار مهمة من البرنامج السنوي.');
        return;
      }
      payload = { programItemId: id, note: note.trim() || null };
    } else {
      if (!titleAr.trim()) {
        setError('يرجى إدخال عنوان النشاط.');
        return;
      }
      payload = { titleAr: titleAr.trim(), note: note.trim() || null };
    }

    setSaving(true);
    const ok = await onSave(selectedDay, selectedPeriod, payload);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="week-slot-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="week-slot-modal-title" className="text-sm font-bold text-foreground">
            إضافة نشاط — {DAYS_AR[selectedDay] ?? ''} (الحصة {selectedPeriod})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="text-muted-foreground hover:text-foreground text-base font-bold px-1"
          >
            ×
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-xs">
          <button
            type="button"
            onClick={() => setMode('program')}
            className={`rounded-md py-1.5 font-medium transition-colors ${
              mode === 'program' ? 'bg-background text-foreground shadow-2xs' : 'text-muted-foreground'
            }`}
          >
            من البرنامج السنوي
          </button>
          <button
            type="button"
            onClick={() => setMode('custom')}
            className={`rounded-md py-1.5 font-medium transition-colors ${
              mode === 'custom' ? 'bg-background text-foreground shadow-2xs' : 'text-muted-foreground'
            }`}
          >
            نشاط مخصص
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label htmlFor="week-slot-day" className="block text-xs font-medium text-foreground">
                اليوم
              </label>
              <select
                id="week-slot-day"
                value={selectedDay}
                onChange={(e) => setSelectedDay(Number(e.target.value))}
                className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {DAYS_AR.map((label, idx) => (
                  <option key={label} value={idx}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="week-slot-period" className="block text-xs font-medium text-foreground">
                الحصة
              </label>
              <select
                id="week-slot-period"
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(Number(e.target.value))}
                className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {PERIODS.map((p) => (
                  <option key={p} value={p}>
                    الحصة {p} ({PERIOD_TIMES[p].start}–{PERIOD_TIMES[p].end})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {mode === 'program' ? (
            <div className="space-y-1.5">
              <label htmlFor="week-slot-program-item" className="block text-xs font-medium text-foreground">
                المهمة
              </label>
              {loadingItems ? (
                <div className="text-xs text-muted-foreground py-2">جاري تحميل المهام…</div>
              ) : (
                <select
                  id="week-slot-program-item"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="">— اختر مهمة —</option>
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.titleAr}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <label htmlFor="week-slot-custom-title" className="block text-xs font-medium text-foreground">
                عنوان النشاط
              </label>
              <input
                id="week-slot-custom-title"
                type="text"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                placeholder="مثال: لقاء تنسيقي"
                className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="week-slot-note" className="block text-xs font-medium text-foreground">
              ملاحظة (اختياري)
            </label>
            <textarea
              id="week-slot-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-md border border-input bg-background p-2 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-8 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {saving ? 'جاري الحفظ…' : 'حفظ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
