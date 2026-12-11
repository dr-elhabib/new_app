'use client';

import {
  formatClassCodeAr,
  ReviewCardStatus,
  ReviewTaskType,
  type ReviewCardView,
  timeToMinutes,
  type UpdateReviewCardSlotsInput,
} from '@oriachad/shared';
import { AlertTriangle, Printer, Save } from 'lucide-react';
import { useEffect, useState } from 'react';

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
  EXERCISES: 'تمارين وتطبيقات',
  SUMMARY: 'ملخص ومراجعة خفيفة',
};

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

  useEffect(() => {
    setSlots(card.slots.map((s) => ({ ...s, localId: String(s.id) })));
    setDirty(false);
  }, [card]);

  const readOnly = card.status === ReviewCardStatus.DELIVERED;

  function moveSlotToDay(localId: string, newDay: number) {
    setSlots((prev) =>
      prev.map((s) => (s.localId === localId ? { ...s, dayOfWeek: newDay } : s)),
    );
    setDirty(true);
  }

  function changeSlotTime(localId: string, field: 'startTime' | 'endTime', value: string) {
    setSlots((prev) =>
      prev.map((s) => {
        if (s.localId !== localId) return s;
        const next = { ...s, [field]: value };
        const diff = timeToMinutes(next.endTime) - timeToMinutes(next.startTime);
        return { ...next, durationMinutes: diff > 0 ? diff : s.durationMinutes };
      }),
    );
    setDirty(true);
  }

  function changeTaskType(localId: string, taskType: ReviewTaskType) {
    setSlots((prev) =>
      prev.map((s) => (s.localId === localId ? { ...s, taskType } : s)),
    );
    setDirty(true);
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4">
        <div>
          <h3 className="text-base font-semibold">
            {card.studentNameAr} —{' '}
            <span className="text-muted-foreground">{formatClassCodeAr(card.classNameAr)}</span>
          </h3>
          <p className="text-xs text-muted-foreground">
            الفترة: {card.startDate} ← {card.endDate} ({card.effectiveStudyDays} يوماً فعلياً) ·{' '}
            {card.totalWeeklyMinutes} دقيقة/أسبوع
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onStatusChange && (
            <select
              aria-label="حالة البطاقة"
              value={card.status}
              onChange={(e) => void onStatusChange(e.target.value as ReviewCardStatus)}
              className="rounded-md border bg-background px-2.5 py-1.5 text-xs"
            >
              <option value={ReviewCardStatus.DRAFT}>مسودة</option>
              <option value={ReviewCardStatus.FINALIZED}>معتمدة</option>
              <option value={ReviewCardStatus.DELIVERED}>مسلمة للتلميذ</option>
            </select>
          )}

          {!readOnly && (
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
            >
              <Save className="size-3.5" />
              {saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
            </button>
          )}

          {onPrintPdf && (
            <button
              type="button"
              onClick={() => void onPrintPdf()}
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted"
            >
              <Printer className="size-3.5" />
              طباعة PDF
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-2 rounded-lg border bg-card p-3">
          <h4 className="text-sm font-medium">توزيع الدقائق حسب المواد</h4>
          <ul className="space-y-2">
            {card.subjects.map((subj) => (
              <li
                key={subj.subjectCode}
                className="rounded-md border bg-background p-2 text-xs"
              >
                <div className="flex items-center justify-between font-medium">
                  <span>{subj.subjectNameAr}</span>
                  <span>{subj.allocatedMinutes} د</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-muted-foreground">
                  <span>
                    المعامل {subj.coefficient} · العلامة {subj.referenceMark ?? '—'}
                  </span>
                  <span>{Math.round(subj.percentage * 100)}%</span>
                </div>
                {subj.insufficientTime && (
                  <div className="mt-1 inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-800">
                    <AlertTriangle className="size-3" />
                    <span>وقت غير كافٍ</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </aside>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {DAYS_AR.map((day) => {
            const daySlots = slots.filter((s) => s.dayOfWeek === day.dayOfWeek);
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
                className="min-h-[160px] rounded-lg border bg-card p-3"
              >
                <div className="mb-2 flex items-center justify-between border-b pb-1.5 text-sm font-semibold">
                  <span>{day.label}</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    {daySlots.reduce((sum, s) => sum + s.durationMinutes, 0)} د
                  </span>
                </div>

                <div className="space-y-2">
                  {daySlots.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">لا توجد حصص</p>
                  ) : (
                    daySlots.map((slot) => (
                      <div
                        key={slot.localId}
                        draggable={!readOnly}
                        onDragStart={() => setDraggedId(slot.localId)}
                        className="rounded-md border bg-background p-2 text-xs shadow-xs"
                      >
                        <div className="flex items-center justify-between font-medium">
                          <span>{slot.subjectNameAr}</span>
                          <span>{slot.durationMinutes} د</span>
                        </div>
                        {readOnly ? (
                          <div className="mt-1 text-[11px] text-muted-foreground">
                            {slot.startTime} – {slot.endTime}
                          </div>
                        ) : (
                          <div className="mt-2 flex flex-col gap-1">
                            <div className="flex items-center gap-1 text-[11px]">
                              <input
                                type="time"
                                aria-label={`بداية حصة ${slot.subjectNameAr}`}
                                value={slot.startTime}
                                onChange={(e) =>
                                  changeSlotTime(slot.localId, 'startTime', e.target.value)
                                }
                                className="w-full rounded border bg-card px-1 py-0.5 text-[11px]"
                              />
                              <span>–</span>
                              <input
                                type="time"
                                aria-label={`نهاية حصة ${slot.subjectNameAr}`}
                                value={slot.endTime}
                                onChange={(e) =>
                                  changeSlotTime(slot.localId, 'endTime', e.target.value)
                                }
                                className="w-full rounded border bg-card px-1 py-0.5 text-[11px]"
                              />
                            </div>
                            <select
                              aria-label={`نقل حصة ${slot.subjectNameAr} إلى يوم`}
                              value={slot.dayOfWeek}
                              onChange={(e) => moveSlotToDay(slot.localId, Number(e.target.value))}
                              className="rounded border bg-card px-1.5 py-0.5 text-[11px]"
                            >
                              {DAYS_AR.map((d) => (
                                <option key={d.dayOfWeek} value={d.dayOfWeek}>
                                  {d.label}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label={`نوع النشاط لحصة ${slot.subjectNameAr}`}
                              value={slot.taskType}
                              onChange={(e) =>
                                changeTaskType(slot.localId, e.target.value as ReviewTaskType)
                              }
                              className="rounded border bg-card px-1.5 py-0.5 text-[11px]"
                            >
                              {Object.entries(TASK_LABELS).map(([k, label]) => (
                                <option key={k} value={k}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
