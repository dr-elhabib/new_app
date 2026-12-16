'use client';

import {
  type AvailabilityPresetView,
  formatClassCodeAr,
  type ReviewCardView,
  type StudentRow,
  Term,
} from '@oriachad/shared';
import { Check, Search, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { reviewCardsService } from '@/services/review-cards.service';
import { studentsService } from '@/services/students.service';
import {
  AvailabilitySlotsEditor,
  type EditableAvailabilityWindow,
  validateEditableSlots,
} from './AvailabilitySlotsEditor';

const DEFAULT_SINGLE_SLOTS: EditableAvailabilityWindow[] = [
  { uid: 's-0', dayOfWeek: 0, startTime: '17:00', endTime: '19:00' },
  { uid: 's-2', dayOfWeek: 2, startTime: '17:00', endTime: '19:00' },
  { uid: 's-5', dayOfWeek: 5, startTime: '09:00', endTime: '12:00' },
];

export function SingleGenerateDialog({
  open,
  onClose,
  students: initialStudents,
  presets,
  initialStudentId,
  referenceTerm,
  targetTerm,
  onGenerated,
}: {
  open: boolean;
  onClose: () => void;
  students: StudentRow[];
  presets: AvailabilityPresetView[];
  initialStudentId?: string;
  referenceTerm: Term;
  targetTerm: Term;
  onGenerated: (card: ReviewCardView) => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState<string>(initialStudentId ?? '');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<StudentRow[]>(initialStudents);
  const [searching, setSearching] = useState(false);
  const [slots, setSlots] = useState<EditableAvailabilityWindow[]>(DEFAULT_SINGLE_SLOTS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setResults(initialStudents);
    if (initialStudentId) setSelectedId(initialStudentId);
    setError(null);
  }, [open, initialStudents, initialStudentId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(initialStudents);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      studentsService
        .list({ limit: 30, q: trimmed })
        .then((page) => {
          if (!cancelled) setResults(page.items);
        })
        .catch(() => {
          // Keep current results if search fails transiently
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query, initialStudents]);

  if (!open) return null;

  const slotError = validateEditableSlots(slots);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || slotError) return;
    setError(null);
    setSubmitting(true);
    try {
      const created = await reviewCardsService.generateSingle({
        studentId: Number(selectedId),
        referenceTerm,
        targetTerm,
        availabilitySlots: slots.map(({ dayOfWeek, startTime, endTime }) => ({
          dayOfWeek,
          startTime,
          endTime,
        })),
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
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <UserPlus className="size-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">توليد بطاقة لتلميذ محدد</h3>
              <p className="text-[11px] text-slate-400">
                اختر التلميذ وحدد فترات فراغه الأسبوعية لتوليد الجدول تلقائياً
              </p>
            </div>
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

        <div className="space-y-2">
          <label htmlFor="single-student-search" className="text-xs font-semibold text-slate-700">
            اختر التلميذ
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-2.5 size-4 text-slate-400" />
            <input
              id="single-student-search"
              type="search"
              placeholder="ابحث باسم التلميذ أو القسم..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pe-3 ps-9 text-xs focus:border-slate-400 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200/90 bg-slate-50/40 p-1.5">
            {searching ? (
              <p className="py-4 text-center text-xs text-slate-400">جارٍ البحث...</p>
            ) : results.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">لا توجد نتائج مطابقة.</p>
            ) : (
              <ul className="space-y-1">
                {results.map((st) => {
                  const isSelected = String(st.id) === selectedId;
                  return (
                    <li key={st.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(String(st.id))}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right text-xs transition ${
                          isSelected
                            ? 'bg-slate-900 font-semibold text-white'
                            : 'bg-white text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        <span className="truncate">{st.fullName}</span>
                        <div className="flex shrink-0 items-center gap-2">
                          {st.classCode && (
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                                isSelected
                                  ? 'bg-white/15 text-white'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {formatClassCodeAr(st.classCode)}
                            </span>
                          )}
                          {isSelected && <Check className="size-3.5" />}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <AvailabilitySlotsEditor slots={slots} onChange={setSlots} presets={presets} />

        {error && <p className="text-xs text-destructive">{error}</p>}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={!selectedId || Boolean(slotError) || submitting}
            className="rounded-xl bg-[#1E293B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0F172A] disabled:opacity-50"
          >
            {submitting ? 'جارٍ التوليد...' : 'توليد البطاقة'}
          </button>
        </div>
      </form>
    </div>
  );
}
