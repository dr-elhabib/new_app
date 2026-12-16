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
  Coffee,
  Plus,
  Printer,
  Save,
  Trash2,
  X,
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
  const [dragOverDay, setDragOverDay] = useState<number | null>(null);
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

          {!readOnly && dirty && (
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 border border-amber-200">
              تعديلات غير محفوظة
            </span>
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
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200/80">
            <table className="w-full text-right text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">المادة</th>
                  <th className="px-3 py-2 text-center font-medium">المعامل</th>
                  <th className="px-3 py-2 text-center font-medium">العلامة</th>
                  <th className="w-[42%] px-3 py-2 font-medium">توزيع الوقت</th>
                  <th className="px-3 py-2 text-center font-medium">النسبة</th>
                  <th className="px-3 py-2 text-left font-medium">المدة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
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
                    <tr key={subj.subjectCode} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`size-2.5 shrink-0 rounded-full ${palette.bar}`} />
                          <span className="font-semibold text-slate-900">{subj.subjectNameAr}</span>
                          {subj.insufficientTime && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                              <AlertTriangle className="size-3" />
                              <span>وقت غير كافٍ</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-center tabular-nums text-slate-600">
                        {subj.coefficient}
                      </td>
                      <td className="px-3 py-2 text-center tabular-nums">
                        <strong className={isLowMark ? 'text-rose-600' : 'text-slate-800'}>
                          {subj.referenceMark ?? '—'}
                        </strong>
                      </td>
                      <td className="px-3 py-2">
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${palette.bar}`}
                            style={{ width: `${pct > 0 ? Math.max(2, Math.min(100, pct)) : 0}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2 text-center font-semibold tabular-nums text-slate-700">
                        {pct}%
                      </td>
                      <td className="px-3 py-2 text-left">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold tabular-nums ${palette.badge}`}
                        >
                          {minutes} د
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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
              ? 'grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]'
              : 'grid gap-2.5 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7'
          }
        >
          {visibleDays.map((day) => {
            const daySlots = slots
              .filter((s) => s.dayOfWeek === day.dayOfWeek)
              .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
            const dayMinutes = daySlots.reduce((sum, s) => sum + s.durationMinutes, 0);
            const maxDayMinutes = Math.max(
              180,
              ...DAYS_AR.map((d) =>
                slots
                  .filter((s) => s.dayOfWeek === d.dayOfWeek)
                  .reduce((acc, s) => acc + s.durationMinutes, 0),
              ),
            );
            const dayLoadPct = Math.round((dayMinutes / maxDayMinutes) * 100);

            return (
              <div
                key={day.dayOfWeek}
                onDragOver={(e) => {
                  if (!readOnly) {
                    e.preventDefault();
                    setDragOverDay(day.dayOfWeek);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverDay === day.dayOfWeek) setDragOverDay(null);
                }}
                onDrop={() => {
                  if (!readOnly && draggedId) {
                    moveSlotToDay(draggedId, day.dayOfWeek);
                    setDraggedId(null);
                    setDragOverDay(null);
                  }
                }}
                className={`flex min-h-[280px] flex-col rounded-2xl border p-2.5 transition ${
                  dragOverDay === day.dayOfWeek
                    ? 'border-slate-800 bg-slate-100/80 ring-2 ring-slate-800/15'
                    : daySlots.length > 0
                      ? 'border-slate-200/90 bg-white'
                      : 'border-dashed border-slate-200 bg-slate-50/40'
                }`}
              >
                <div className="mb-2.5 space-y-1.5 border-b border-slate-100 pb-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                    <span>{day.label}</span>
                    <div className="flex items-center gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                          dayMinutes > 0
                            ? 'bg-slate-900 text-white'
                            : 'border bg-white text-slate-400'
                        }`}
                      >
                        {dayMinutes} د
                      </span>
                      {!readOnly && (
                        <button
                          type="button"
                          aria-label={`إضافة حصة يوم ${day.label}`}
                          onClick={() => openNewSlotModal(day.dayOfWeek)}
                          className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-slate-700 transition-all duration-300"
                      style={{ width: `${dayLoadPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex-1 space-y-2">
                  {daySlots.length === 0 ? (
                    <div className="flex h-full min-h-[190px] flex-col items-center justify-center p-3 text-center">
                      <Coffee className="mb-1.5 size-5 text-slate-300" />
                      <p className="text-[11px] font-medium text-slate-400">يوم راحة</p>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => openNewSlotModal(day.dayOfWeek)}
                          className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 transition hover:border-slate-500 hover:text-slate-800"
                        >
                          <Plus className="size-3" />
                          إضافة حصة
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
                          onDragEnd={() => {
                            setDraggedId(null);
                            setDragOverDay(null);
                          }}
                          onClick={() => {
                            if (!readOnly) {
                              setIsNewSlot(false);
                              setEditingSlot(slot);
                            }
                          }}
                          className={`w-full space-y-2 rounded-xl border border-slate-200 border-s-4 ${palette.border} bg-white p-3 text-right shadow-xs transition hover:border-slate-300 hover:shadow-sm ${
                            draggedId === slot.localId ? 'opacity-50' : ''
                          }`}
                        >
                          {/* 1. Subject name — clear primary focus */}
                          <div className="text-[13px] font-bold leading-snug text-slate-900">
                            {slot.subjectNameAr}
                          </div>

                          {/* 2. Time range (LTR) + duration */}
                          <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                            <span dir="ltr" className="font-semibold text-slate-600">
                              {slot.startTime} - {slot.endTime}
                            </span>
                            <span className="font-medium text-slate-400">
                              {slot.durationMinutes} د
                            </span>
                          </div>

                          {/* 3. Calm activity label */}
                          <div className="border-t border-slate-100 pt-1.5 text-[11px] text-slate-500">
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
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingSlot(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={commitModalEdit}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex size-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                  <Calendar className="size-4" />
                </div>
                <h4 className="text-sm font-bold text-slate-900">
                  {isNewSlot ? 'إضافة حصة جديدة' : 'تعديل الحصة'}
                </h4>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setEditingSlot(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">المادة</span>
                <select
                  value={editingSlot.subjectCode}
                  onChange={(e) =>
                    setEditingSlot({ ...editingSlot, subjectCode: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm focus:bg-white focus:outline-none"
                >
                  {card.subjects.map((s) => (
                    <option key={s.subjectCode} value={s.subjectCode}>
                      {s.subjectNameAr}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">اليوم</span>
                <select
                  aria-label="يوم الحصة"
                  value={editingSlot.dayOfWeek}
                  onChange={(e) =>
                    setEditingSlot({ ...editingSlot, dayOfWeek: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm focus:bg-white focus:outline-none"
                >
                  {DAYS_AR.map((d) => (
                    <option key={d.dayOfWeek} value={d.dayOfWeek}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">من</span>
                  <input
                    type="time"
                    value={editingSlot.startTime}
                    onChange={(e) =>
                      setEditingSlot({ ...editingSlot, startTime: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-1.5 tabular-nums focus:bg-white focus:outline-none"
                    required
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">إلى</span>
                  <input
                    type="time"
                    value={editingSlot.endTime}
                    onChange={(e) =>
                      setEditingSlot({ ...editingSlot, endTime: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-1.5 tabular-nums focus:bg-white focus:outline-none"
                    required
                  />
                </label>
              </div>

              {(() => {
                const dur =
                  timeToMinutes(editingSlot.endTime) - timeToMinutes(editingSlot.startTime);
                return dur > 0 ? (
                  <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-600">
                    <Clock className="size-3.5 text-slate-400" />
                    <span>مدة الحصة: {dur} دقيقة</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
                    <AlertTriangle className="size-3.5 shrink-0" />
                    <span>وقت النهاية يجب أن يكون بعد وقت البداية.</span>
                  </div>
                );
              })()}

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">نوع النشاط</span>
                <select
                  value={editingSlot.taskType}
                  onChange={(e) =>
                    setEditingSlot({
                      ...editingSlot,
                      taskType: e.target.value as ReviewTaskType,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm focus:bg-white focus:outline-none"
                >
                  {Object.entries(TASK_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              {!isNewSlot ? (
                <button
                  type="button"
                  onClick={deleteEditingSlot}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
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
                  className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={
                    timeToMinutes(editingSlot.endTime) <= timeToMinutes(editingSlot.startTime)
                  }
                  className="rounded-xl bg-[#1E293B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0F172A] disabled:opacity-50"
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
