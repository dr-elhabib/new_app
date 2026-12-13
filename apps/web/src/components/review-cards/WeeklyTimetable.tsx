'use client';

import {
  formatClassCodeAr,
  ReviewCardStatus,
  ReviewTaskType,
  type ReviewCardView,
  timeToMinutes,
  type UpdateReviewCardSlotsInput,
} from '@oriachad/shared';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Plus,
  Printer,
  Save,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

const DAYS_AR = [
  { dayOfWeek: 0, label: 'الأحد' },
  { dayOfWeek: 1, label: 'الاثنين' },
  { dayOfWeek: 2, label: 'الثلاثاء' },
  { dayOfWeek: 3, label: 'الأربعاء' },
  { dayOfWeek: 4, label: 'الخميس' },
  { dayOfWeek: 5, label: 'الجمعة' },
  { dayOfWeek: 6, label: 'السبت' },
];

const TASK_LABELS: Record<ReviewTaskType, string> = {
  REVISION: 'مراجعة الدرس',
  EXERCISES: 'حل تمارين وتطبيقات',
  SUMMARY: 'ملخص ومراجعة خفيفة',
};

const SUBJECT_PALETTE = [
  { border: 'border-s-slate-800', bar: 'bg-slate-800', badge: 'bg-slate-100 text-slate-800' },
  { border: 'border-s-amber-500', bar: 'bg-amber-500', badge: 'bg-amber-50 text-amber-700' },
  { border: 'border-s-sky-500', bar: 'bg-sky-500', badge: 'bg-sky-50 text-sky-700' },
  { border: 'border-s-rose-500', bar: 'bg-rose-500', badge: 'bg-rose-50 text-rose-700' },
  { border: 'border-s-emerald-500', bar: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700' },
  { border: 'border-s-violet-500', bar: 'bg-violet-500', badge: 'bg-violet-50 text-violet-700' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ت';
  if (parts.length === 1) return parts[0]?.slice(0, 2).toUpperCase() ?? 'ت';
  return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
}

interface EditableSlot {
  localId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subjectCode: string;
  subjectNameAr: string;
  durationMinutes: number;
  taskType: ReviewTaskType;
}

export function WeeklyTimetable({
  card,
  onSaveSlots,
  onStatusChange,
  onPrintPdf,
}: {
  card: ReviewCardView;
  onSaveSlots: (slots: UpdateReviewCardSlotsInput['slots']) => Promise<void>;
  onStatusChange?: (status: ReviewCardStatus) => Promise<void>;
  onPrintPdf?: () => Promise<void>;
}) {
  const [slots, setSlots] = useState<EditableSlot[]>(() =>
    card.slots.map((s) => ({ ...s, localId: String(s.id) })),
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [showAllocation, setShowAllocation] = useState(true);
  const [onlyScheduledDays, setOnlyScheduledDays] = useState(false);
  const [editingSlot, setEditingSlot] = useState<EditableSlot | null>(null);
  const [isNewSlot, setIsNewSlot] = useState(false);

  useEffect(() => {
    setSlots(card.slots.map((s) => ({ ...s, localId: String(s.id) })));
    setDirty(false);
    setEditingSlot(null);
  }, [card]);

  const readOnly = card.status === ReviewCardStatus.DELIVERED;

  const subjectColorMap = useMemo(() => {
    const map = new Map<string, (typeof SUBJECT_PALETTE)[number]>();
    card.subjects.forEach((s, idx) => {
      map.set(s.subjectCode, SUBJECT_PALETTE[idx % SUBJECT_PALETTE.length]!);
    });
    return map;
  }, [card.subjects]);

  const liveTotalMinutes = useMemo(
    () => slots.reduce((sum, s) => sum + s.durationMinutes, 0),
    [slots],
  );

  const liveMinutesBySubject = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of slots) {
      map.set(s.subjectCode, (map.get(s.subjectCode) ?? 0) + s.durationMinutes);
    }
    return map;
  }, [slots]);

  function moveSlotToDay(localId: string, newDay: number) {
    setSlots((prev) =>
      prev.map((s) => (s.localId === localId ? { ...s, dayOfWeek: newDay } : s)),
    );
    setDirty(true);
  }

  function openNewSlotModal(dayOfWeek = 0) {
    const firstSubj = card.subjects[0];
    if (!firstSubj) return;
    setIsNewSlot(true);
    setEditingSlot({
      localId: `new-${Date.now()}`,
      dayOfWeek,
      startTime: '17:00',
      endTime: '18:30',
      subjectCode: firstSubj.subjectCode,
      subjectNameAr: firstSubj.subjectNameAr,
      durationMinutes: 90,
      taskType: ReviewTaskType.REVISION,
    });
  }

  function commitModalEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSlot) return;
    const duration = timeToMinutes(editingSlot.endTime) - timeToMinutes(editingSlot.startTime);
    if (duration <= 0) return;
    const subj = card.subjects.find((s) => s.subjectCode === editingSlot.subjectCode);
    const finalized: EditableSlot = {
      ...editingSlot,
      subjectNameAr: subj?.subjectNameAr ?? editingSlot.subjectNameAr,
      durationMinutes: duration,
    };

    if (isNewSlot) {
      setSlots((prev) => [...prev, finalized]);
    } else {
      setSlots((prev) => prev.map((s) => (s.localId === finalized.localId ? finalized : s)));
    }
    setDirty(true);
    setEditingSlot(null);
  }

  function deleteEditingSlot() {
    if (!editingSlot) return;
    setSlots((prev) => prev.filter((s) => s.localId !== editingSlot.localId));
    setDirty(true);
    setEditingSlot(null);
  }

  async function handleSave() {
    setSaving(true);
    try {
      await onSaveSlots(
        slots.map((s) => ({
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime,
          subjectCode: s.subjectCode,
          taskType: s.taskType,
        })),
      );
      setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  const visibleDays = onlyScheduledDays
    ? DAYS_AR.filter((d) => slots.some((s) => s.dayOfWeek === d.dayOfWeek))
    : DAYS_AR;

  const hoursLabel = (liveTotalMinutes / 60).toFixed(1).replace(/\.0$/, '');

  return (
    <div className="space-y-4">
      {/* Student header card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-700">
            {getInitials(card.studentNameAr)}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">{card.studentNameAr}</h2>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {formatClassCodeAr(card.classNameAr)}
              </span>
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3.5" />
                {card.startDate} — {card.endDate} ({card.effectiveStudyDays} يوماً فعلياً)
              </span>
              <span>·</span>
              <span className="font-semibold text-slate-800">
                {liveTotalMinutes} دقيقة/أسبوع ({hoursLabel} ساعات)
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onStatusChange && (
            <select
              aria-label="حالة البطاقة"
              value={card.status}
              onChange={(e) => void onStatusChange(e.target.value as ReviewCardStatus)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value={ReviewCardStatus.DRAFT}>مسودة</option>
              <option value={ReviewCardStatus.FINALIZED}>معتمدة</option>
              <option value={ReviewCardStatus.DELIVERED}>معتمدة ومُسلَّمة</option>
            </select>
          )}

          {!readOnly && (
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 enabled:bg-[#1E293B] enabled:text-white disabled:opacity-60"
            >
              <Save className="size-3.5" />
              {saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
            </button>
          )}

          {onPrintPdf && (
            <button
              type="button"
              onClick={() => void onPrintPdf()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="size-3.5" />
              طباعة بطاقة التلميذ PDF
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Subject Allocation Strip */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Clock className="size-4 text-slate-600" />
            <h3 className="text-sm font-bold text-slate-900">
              توزيع الدقائق حسب المواد{' '}
              <span className="text-xs font-normal text-slate-400">
                (حسب المعامل وعلامة الفصل المرجعي — يتحدث تلقائياً مع تعديل الحصص)
              </span>
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowAllocation((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <span>{showAllocation ? 'إخفاء' : 'إظهار'}</span>
            {showAllocation ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
        </div>

        {showAllocation && (
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-[repeat(auto-fit,minmax(160px,1fr))]">
            {card.subjects.map((subj) => {
              const palette = subjectColorMap.get(subj.subjectCode) ?? SUBJECT_PALETTE[0]!;
              const minutes =
                slots.length > 0
                  ? (liveMinutesBySubject.get(subj.subjectCode) ?? 0)
                  : subj.allocatedMinutes;
              const pct =
                liveTotalMinutes > 0
                  ? Math.round((minutes / liveTotalMinutes) * 100)
                  : Math.round(subj.percentage * 100);
              const isLowMark = subj.referenceMark !== null && subj.referenceMark < 10;

              return (
                <div
                  key={subj.subjectCode}
                  className={`rounded-xl border border-slate-200/90 border-s-4 ${palette.border} bg-slate-50/40 p-3 text-xs`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold text-slate-900">{subj.subjectNameAr}</span>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${palette.badge}`}
                    >
                      {minutes} د
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      معامل {subj.coefficient} ·{' '}
                      <strong className={isLowMark ? 'text-rose-600' : 'text-slate-700'}>
                        {subj.referenceMark ?? '—'}
                      </strong>
                    </span>
                    <span className="font-semibold tabular-nums text-slate-700">{pct}%</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${palette.bar}`}
                      style={{ width: `${Math.min(100, Math.max(4, pct))}%` }}
                    />
                  </div>
                  {subj.insufficientTime && (
                    <div className="mt-1.5 inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                      <AlertTriangle className="size-3" />
                      <span>وقت غير كافٍ</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 7-Day Weekly Timetable */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="size-4 text-slate-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                الجدول الأسبوعي للمراجعة (الأيام السبعة)
              </h3>
              <p className="text-xs text-slate-500">
                انقر على أي حصة لتعديل توقيتها أو نشاطها، أو أضف حصة جديدة لأي يوم
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setOnlyScheduledDays(false)}
                className={`rounded-lg px-3 py-1 font-semibold transition ${
                  !onlyScheduledDays ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                كل الأسبوع (7 أيام)
              </button>
              <button
                type="button"
                onClick={() => setOnlyScheduledDays(true)}
                className={`rounded-lg px-3 py-1 font-semibold transition ${
                  onlyScheduledDays ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                الأيام المبرمجة فقط
              </button>
            </div>

            {!readOnly && (
              <button
                type="button"
                onClick={() => openNewSlotModal(0)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E293B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F172A]"
              >
                <Plus className="size-3.5" />
                إضافة حصة
              </button>
            )}
          </div>
        </div>

        <div
          className={
            onlyScheduledDays
              ? 'grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-[repeat(auto-fit,minmax(185px,1fr))]'
              : 'grid gap-2.5 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7'
          }
        >
          {visibleDays.map((day) => {
            const daySlots = slots
              .filter((s) => s.dayOfWeek === day.dayOfWeek)
              .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
            const dayMinutes = daySlots.reduce((sum, s) => sum + s.durationMinutes, 0);

            return (
              <div
                key={day.dayOfWeek}
                onDragOver={(e) => {
                  if (!readOnly) e.preventDefault();
                }}
                onDrop={() => {
                  if (!readOnly && draggedId) {
                    moveSlotToDay(draggedId, day.dayOfWeek);
                    setDraggedId(null);
                  }
                }}
                className="flex min-h-[250px] flex-col rounded-2xl border border-slate-200/90 bg-slate-50/30 p-2.5"
              >
                <div className="mb-2.5 flex items-center justify-between border-b border-slate-200/70 pb-2 text-xs font-bold text-slate-800">
                  <span>{day.label}</span>
                  <div className="flex items-center gap-1">
                    <span className="rounded-full border bg-white px-2 py-0.5 text-[10px] font-semibold tabular-nums text-slate-500">
                      {dayMinutes} د
                    </span>
                    {!readOnly && (
                      <button
                        type="button"
                        aria-label={`إضافة حصة يوم ${day.label}`}
                        onClick={() => openNewSlotModal(day.dayOfWeek)}
                        className="rounded-md p-0.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 space-y-2">
                  {daySlots.length === 0 ? (
                    <div className="flex h-full min-h-[175px] flex-col items-center justify-center p-3 text-center">
                      <p className="text-[11px] text-slate-400">يوم راحة</p>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => openNewSlotModal(day.dayOfWeek)}
                          className="mt-2 inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:border-slate-400 hover:text-slate-800"
                        >
                          <Plus className="size-3" />
                          إضافة
                        </button>
                      )}
                    </div>
                  ) : (
                    daySlots.map((slot) => {
                      const palette =
                        subjectColorMap.get(slot.subjectCode) ?? SUBJECT_PALETTE[0]!;
                      return (
                        <button
                          key={slot.localId}
                          type="button"
                          draggable={!readOnly}
                          onDragStart={() => setDraggedId(slot.localId)}
                          onClick={() => {
                            if (!readOnly) {
                              setIsNewSlot(false);
                              setEditingSlot(slot);
                            }
                          }}
                          className={`w-full rounded-xl border border-slate-200/90 border-s-4 ${palette.border} bg-white p-2.5 text-right text-xs shadow-xs transition hover:shadow-sm`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate font-bold text-slate-900">
                              {slot.subjectNameAr}
                            </span>
                            <span
                              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${palette.badge}`}
                            >
                              {slot.durationMinutes} د
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1 text-[11px] font-medium tabular-nums text-slate-600">
                            <Clock className="size-3 text-slate-400" />
                            <span>
                              {slot.startTime} - {slot.endTime}
                            </span>
                          </div>
                          <div className="mt-1.5 text-[10px] text-slate-500">
                            {TASK_LABELS[slot.taskType]}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Edit / Add Slot Modal */}
      {editingSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isNewSlot ? 'إضافة حصة جديدة' : 'تعديل الحصة'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <form
            onSubmit={commitModalEdit}
            className="w-full max-w-sm space-y-4 rounded-2xl border bg-background p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold">
                {isNewSlot ? 'إضافة حصة جديدة' : 'تعديل الحصة'}
              </h4>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                إغلاق
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-medium">المادة</span>
                <select
                  value={editingSlot.subjectCode}
                  onChange={(e) =>
                    setEditingSlot({ ...editingSlot, subjectCode: e.target.value })
                  }
                  className="w-full rounded-lg border bg-background px-2.5 py-2 text-sm"
                >
                  {card.subjects.map((s) => (
                    <option key={s.subjectCode} value={s.subjectCode}>
                      {s.subjectNameAr}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-medium">اليوم</span>
                <select
                  aria-label="يوم الحصة"
                  value={editingSlot.dayOfWeek}
                  onChange={(e) =>
                    setEditingSlot({ ...editingSlot, dayOfWeek: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border bg-background px-2.5 py-2 text-sm"
                >
                  {DAYS_AR.map((d) => (
                    <option key={d.dayOfWeek} value={d.dayOfWeek}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="font-medium">من</span>
                  <input
                    type="time"
                    value={editingSlot.startTime}
                    onChange={(e) =>
                      setEditingSlot({ ...editingSlot, startTime: e.target.value })
                    }
                    className="w-full rounded-lg border bg-background px-2.5 py-1.5"
                    required
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-medium">إلى</span>
                  <input
                    type="time"
                    value={editingSlot.endTime}
                    onChange={(e) =>
                      setEditingSlot({ ...editingSlot, endTime: e.target.value })
                    }
                    className="w-full rounded-lg border bg-background px-2.5 py-1.5"
                    required
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-medium">نوع النشاط</span>
                <select
                  value={editingSlot.taskType}
                  onChange={(e) =>
                    setEditingSlot({
                      ...editingSlot,
                      taskType: e.target.value as ReviewTaskType,
                    })
                  }
                  className="w-full rounded-lg border bg-background px-2.5 py-2 text-sm"
                >
                  {Object.entries(TASK_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between pt-2">
              {!isNewSlot ? (
                <button
                  type="button"
                  onClick={deleteEditingSlot}
                  className="inline-flex items-center gap-1 text-xs text-destructive hover:underline"
                >
                  <Trash2 className="size-3.5" />
                  حذف الحصة
                </button>
              ) : (
                <span />
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSlot(null)}
                  className="rounded-lg border px-3 py-1.5 text-xs"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1E293B] px-4 py-1.5 text-xs font-medium text-white"
                >
                  تطبيق
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
