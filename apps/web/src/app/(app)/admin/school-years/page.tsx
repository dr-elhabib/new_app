'use client';

import { useEffect, useState } from 'react';
import type { HolidayInput, SchoolYearInput, TermInput } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';

interface TermRecord {
  id: number;
  schoolYearId: number;
  term: 'T1' | 'T2' | 'T3';
  startsOn: string;
  endsOn: string;
  examStartsOn: string | null;
  examEndsOn: string | null;
}

interface HolidayRecord {
  id: number;
  schoolYearId: number;
  label: string;
  startsOn: string;
  endsOn: string;
}

interface SchoolYearRow {
  id: number;
  label: string;
  startsOn: string;
  endsOn: string;
  published: boolean;
  terms: TermRecord[];
  holidays: HolidayRecord[];
}

const TERM_NAMES: Record<'T1' | 'T2' | 'T3', string> = {
  T1: 'الفصل الأول',
  T2: 'الفصل الثاني',
  T3: 'الفصل الثالث',
};

export default function AdminSchoolYearsPage() {
  const [years, setYears] = useState<SchoolYearRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [label, setLabel] = useState('');
  const [startsOn, setStartsOn] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [terms, setTerms] = useState<TermInput[]>([
    { term: 'T1', startsOn: '', endsOn: '', examStartsOn: '', examEndsOn: '' },
    { term: 'T2', startsOn: '', endsOn: '', examStartsOn: '', examEndsOn: '' },
    { term: 'T3', startsOn: '', endsOn: '', examStartsOn: '', examEndsOn: '' },
  ]);
  const [holidays, setHolidays] = useState<HolidayInput[]>([]);

  // Publish state
  const [publishingId, setPublishingId] = useState<number | null>(null);
  const [publishing, setPublishing] = useState(false);

  const loadYears = () => {
    setLoading(true);
    setError(null);
    apiFetch<SchoolYearRow[]>('/admin/school-years')
      .then(setYears)
      .catch((err) => setError(err.message || 'فشل تحميل السنوات الدراسية'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadYears();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setLabel('');
    setStartsOn('');
    setEndsOn('');
    setTerms([
      { term: 'T1', startsOn: '', endsOn: '', examStartsOn: '', examEndsOn: '' },
      { term: 'T2', startsOn: '', endsOn: '', examStartsOn: '', examEndsOn: '' },
      { term: 'T3', startsOn: '', endsOn: '', examStartsOn: '', examEndsOn: '' },
    ]);
    setHolidays([]);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (y: SchoolYearRow) => {
    setEditingId(y.id);
    setLabel(y.label);
    setStartsOn(y.startsOn);
    setEndsOn(y.endsOn);
    setTerms(
      (['T1', 'T2', 'T3'] as const).map((tCode) => {
        const found = y.terms.find((t) => t.term === tCode);
        return {
          term: tCode,
          startsOn: found?.startsOn || '',
          endsOn: found?.endsOn || '',
          examStartsOn: found?.examStartsOn || '',
          examEndsOn: found?.examEndsOn || '',
        };
      }),
    );
    setHolidays(
      y.holidays.map((h) => ({
        label: h.label,
        startsOn: h.startsOn,
        endsOn: h.endsOn,
      })),
    );
    setFormError(null);
    setModalOpen(true);
  };

  const handleTermChange = (index: number, field: keyof TermInput, val: string) => {
    setTerms((prev) => {
      const next = [...prev];
      const cur = next[index];
      if (cur) {
        next[index] = { ...cur, [field]: val };
      }
      return next;
    });
  };

  const addHoliday = () => {
    setHolidays((prev) => [...prev, { label: '', startsOn: '', endsOn: '' }]);
  };

  const updateHoliday = (index: number, field: keyof HolidayInput, val: string) => {
    setHolidays((prev) => {
      const next = [...prev];
      const cur = next[index];
      if (cur) {
        next[index] = { ...cur, [field]: val };
      }
      return next;
    });
  };

  const removeHoliday = (index: number) => {
    setHolidays((prev) => prev.filter((_, i) => i !== index));
  };

  const saveYear = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);

    const payload: SchoolYearInput = {
      label,
      startsOn,
      endsOn,
      terms: terms.map((t) => ({
        ...t,
        examStartsOn: t.examStartsOn || null,
        examEndsOn: t.examEndsOn || null,
      })),
      holidays,
    };

    try {
      if (editingId) {
        await apiFetch(`/admin/school-years/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/admin/school-years', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      loadYears();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'حدث خطأ في الحفظ';
      setFormError(message);
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!publishingId) return;
    setPublishing(true);
    try {
      await apiFetch(`/admin/school-years/${publishingId}/publish`, {
        method: 'POST',
      });
      setPublishingId(null);
      loadYears();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل نشر السنة الدراسية',
        variant: 'destructive',
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">إدارة السنوات الدراسية</h1>
          <p className="text-sm text-slate-500">تهيئة الفصول، تواريخ الامتحانات والعطل الرسمية</p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white shadow hover:bg-brand-dark"
        >
          + إضافة سنة دراسية
        </button>
      </div>

      {error && <div className="rounded-md bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <p className="py-8 text-center text-slate-500">جاري التحميل...</p>
      ) : years.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-slate-500">
          لا توجد سنوات دراسية مسجلة حاليًا
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-700">
              <tr>
                <th className="p-3">السنة الدراسية</th>
                <th className="p-3">تاريخ البداية</th>
                <th className="p-3">تاريخ النهاية</th>
                <th className="p-3">الحالة</th>
                <th className="p-3">الفصول</th>
                <th className="p-3">العطل</th>
                <th className="p-3">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {years.map((y) => (
                <tr key={y.id} className="hover:bg-slate-50/50">
                  <td className="p-3 font-semibold text-slate-900">{y.label}</td>
                  <td className="p-3 text-slate-600">{y.startsOn}</td>
                  <td className="p-3 text-slate-600">{y.endsOn}</td>
                  <td className="p-3">
                    {y.published ? (
                      <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        منشورة ومتاحة
                      </span>
                    ) : (
                      <span className="inline-block rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                        مسودة
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-slate-600">{y.terms.length} فصول</td>
                  <td className="p-3 text-slate-600">{y.holidays.length} عطل</td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(y)}
                        className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        تعديل
                      </button>
                      {!y.published && (
                        <button
                          type="button"
                          onClick={() => setPublishingId(y.id)}
                          className="rounded bg-brand px-2.5 py-1 text-xs font-medium text-white hover:bg-brand-dark"
                        >
                          نشر
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-xl font-bold text-slate-900">
              {editingId ? 'تعديل السنة الدراسية' : 'إضافة سنة دراسية جديدة'}
            </h2>

            {formError && (
              <div className="mt-4 rounded-md bg-rose-50 p-3 text-sm text-rose-700">
                {formError}
              </div>
            )}

            <form onSubmit={saveYear} className="mt-4 space-y-6">
              {/* Year details */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    السنة (مثال: 2026/2027)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="2026/2027"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 p-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    تاريخ بداية السنة
                  </label>
                  <input
                    type="date"
                    required
                    value={startsOn}
                    onChange={(e) => setStartsOn(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 p-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    تاريخ نهاية السنة
                  </label>
                  <input
                    type="date"
                    required
                    value={endsOn}
                    onChange={(e) => setEndsOn(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 p-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              {/* Terms */}
              <div className="space-y-3">
                <h3 className="font-semibold text-slate-800">الفصول الدراسية</h3>
                {terms.map((t, idx) => (
                  <div
                    key={t.term}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3"
                  >
                    <span className="font-medium text-brand">{TERM_NAMES[t.term]}</span>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                      <div>
                        <label className="block text-xs text-slate-600">بداية الفصل</label>
                        <input
                          type="date"
                          required
                          value={t.startsOn}
                          onChange={(e) => handleTermChange(idx, 'startsOn', e.target.value)}
                          className="mt-1 w-full rounded border border-slate-300 p-1.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600">نهاية الفصل</label>
                        <input
                          type="date"
                          required
                          value={t.endsOn}
                          onChange={(e) => handleTermChange(idx, 'endsOn', e.target.value)}
                          className="mt-1 w-full rounded border border-slate-300 p-1.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600">بداية الامتحانات</label>
                        <input
                          type="date"
                          value={t.examStartsOn || ''}
                          onChange={(e) => handleTermChange(idx, 'examStartsOn', e.target.value)}
                          className="mt-1 w-full rounded border border-slate-300 p-1.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600">نهاية الامتحانات</label>
                        <input
                          type="date"
                          value={t.examEndsOn || ''}
                          onChange={(e) => handleTermChange(idx, 'examEndsOn', e.target.value)}
                          className="mt-1 w-full rounded border border-slate-300 p-1.5 text-xs text-slate-900"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Holidays */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-slate-800">العطل الرسمية</h3>
                  <button
                    type="button"
                    onClick={addHoliday}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    + إضافة عطلة
                  </button>
                </div>

                {holidays.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">لا توجد عطل مضافة</p>
                ) : (
                  <div className="space-y-2">
                    {holidays.map((h, hIdx) => (
                      <div
                        key={hIdx}
                        className="flex flex-wrap items-center gap-3 rounded border border-slate-200 bg-white p-3"
                      >
                        <div className="flex-1 min-w-[150px]">
                          <input
                            type="text"
                            required
                            placeholder="اسم العطلة (مثل: عطلة الشتاء)"
                            value={h.label}
                            onChange={(e) => updateHoliday(hIdx, 'label', e.target.value)}
                            className="w-full rounded border border-slate-300 p-1.5 text-xs text-slate-900"
                          />
                        </div>
                        <div>
                          <input
                            type="date"
                            required
                            value={h.startsOn}
                            onChange={(e) => updateHoliday(hIdx, 'startsOn', e.target.value)}
                            className="rounded border border-slate-300 p-1.5 text-xs text-slate-900"
                          />
                        </div>
                        <div>
                          <input
                            type="date"
                            required
                            value={h.endsOn}
                            onChange={(e) => updateHoliday(hIdx, 'endsOn', e.target.value)}
                            className="rounded border border-slate-300 p-1.5 text-xs text-slate-900"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeHoliday(hIdx)}
                          className="text-xs text-rose-600 hover:underline"
                        >
                          حذف
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                >
                  {saving ? 'جاري الحفظ...' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Publish Modal */}
      {publishingId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900">تأكيد نشر السنة الدراسية</h3>
            <p className="text-sm text-slate-600">
              هل أنت متأكد من نشر هذه السنة الدراسية؟ ستصبح متاحة لجميع المستشارين وتدخل حيز التفعيل
              وفق جدولها الزمني.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPublishingId(null)}
                className="rounded border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handlePublish}
                disabled={publishing}
                className="rounded bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                {publishing ? 'جاري النشر...' : 'نشر الآن'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
