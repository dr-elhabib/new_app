'use client';

import { useEffect, useState } from 'react';
import {
  type HolidayInput,
  schoolYearInputSchema,
  type SchoolYearInput,
  type TermInput,
} from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooEmptyState } from '@/components/odoo/inputs';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { ApiClientError, apiFetch } from '@/lib/api';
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

type SchoolYearListItem = Omit<SchoolYearRow, 'id'> & { id: string };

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

    const payload: SchoolYearInput = {
      label: label.trim(),
      startsOn,
      endsOn,
      terms: terms.map((t) => ({
        ...t,
        examStartsOn: t.examStartsOn || null,
        examEndsOn: t.examEndsOn || null,
      })),
      holidays,
    };

    const validation = schoolYearInputSchema.safeParse(payload);
    if (!validation.success) {
      const firstIssue = validation.error.issues[0];
      setFormError(firstIssue?.message || 'تحقق من البيانات المدخلة.');
      return;
    }

    setSaving(true);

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
      if (err instanceof ApiClientError) {
        const details = err.details as
          | { issues?: Array<{ field?: string; message?: string }> }
          | Array<{ message?: string }>
          | undefined;

        if (
          details &&
          'issues' in details &&
          Array.isArray(details.issues) &&
          details.issues[0]?.message
        ) {
          setFormError(details.issues[0].message);
        } else if (Array.isArray(details) && details[0]?.message) {
          setFormError(details[0].message);
        } else if (err.field) {
          setFormError(`خطأ في الحقل (${err.field}): ${err.message}`);
        } else {
          setFormError(err.message);
        }
      } else {
        const message = err instanceof Error ? err.message : 'حدث خطأ في الحفظ';
        setFormError(message);
      }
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

  const columns: OdooListColumn<SchoolYearListItem>[] = [
    {
      key: 'label',
      label: 'السنة الدراسية',
      sortable: true,
      render: (_val, y) => <span className="font-semibold text-foreground">{y.label}</span>,
    },
    {
      key: 'startsOn',
      label: 'تاريخ البداية',
      sortable: true,
      render: (_val, y) => (
        <span className="text-muted-foreground tabular-nums">{y.startsOn}</span>
      ),
    },
    {
      key: 'endsOn',
      label: 'تاريخ النهاية',
      sortable: true,
      render: (_val, y) => (
        <span className="text-muted-foreground tabular-nums">{y.endsOn}</span>
      ),
    },
    {
      key: 'published',
      label: 'الحالة',
      render: (_val, y) =>
        y.published ? (
          <span className="inline-block rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-800 border border-emerald-500/20">
            منشورة ومتاحة
          </span>
        ) : (
          <span className="inline-block rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-800 border border-amber-500/20">
            مسودة
          </span>
        ),
    },
    {
      key: 'terms',
      label: 'الفصول',
      render: (_val, y) => (
        <span className="text-muted-foreground">{y.terms.length} فصول</span>
      ),
    },
    {
      key: 'holidays',
      label: 'العطل',
      render: (_val, y) => (
        <span className="text-muted-foreground">{y.holidays.length} عطل</span>
      ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      render: (_val, y) => {
        const original = years.find((yr) => String(yr.id) === y.id);
        return (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => original && openEditModal(original)}
              className="inline-flex h-7 items-center justify-center rounded-md border border-input bg-background px-2.5 text-xs hover:bg-muted transition-colors"
            >
              تعديل
            </button>
            {!y.published && (
              <button
                type="button"
                onClick={() => setPublishingId(Number(y.id))}
                className="inline-flex h-7 items-center justify-center rounded-md bg-primary text-primary-foreground px-2.5 text-xs font-medium hover:bg-primary/90 transition-colors"
              >
                نشر
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <ControlPanel
        breadcrumbs={[{ label: 'الإدارة', href: '/admin' }, { label: 'السنوات الدراسية' }]}
        primaryAction={{ label: '+ إضافة سنة دراسية', onClick: openCreateModal }}
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl text-sm border bg-destructive/10 border-destructive/20 text-destructive flex items-center justify-between"
        >
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">جاري التحميل…</div>
      ) : years.length === 0 ? (
        <OdooEmptyState
          title="لا توجد سنوات دراسية مسجلة حاليًا"
          description="قم بإضافة سنة دراسية جديدة لتهيئة الفصول وتواريخ الامتحانات والعطل الرسمية."
          actionLabel="+ إضافة سنة دراسية"
          onAction={openCreateModal}
        />
      ) : (
        <OdooListView<SchoolYearListItem>
          columns={columns}
          data={years.map((y) => ({ ...y, id: String(y.id) }))}
          emptyMessage="لا توجد سنوات دراسية مسجلة حاليًا"
        />
      )}

      {/* Publish Confirm Dialog */}
      <OdooConfirmDialog
        open={publishingId !== null}
        onOpenChange={(open) => {
          if (!open) setPublishingId(null);
        }}
        variant="primary"
        title="تأكيد نشر السنة الدراسية"
        description="هل أنت متأكد من نشر هذه السنة الدراسية؟ ستصبح متاحة لجميع المستشارين وتدخل حيز التفعيل وفق جدولها الزمني."
        confirmLabel={publishing ? 'جاري النشر…' : 'نشر الآن'}
        onConfirm={handlePublish}
      />

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-card border border-border p-6 shadow-xl">
            <h2 className="text-xl font-bold text-foreground">
              {editingId ? 'تعديل السنة الدراسية' : 'إضافة سنة دراسية جديدة'}
            </h2>

            {formError && (
              <div className="mt-4 rounded-xl bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive flex items-center gap-2 font-medium">
                <span className="text-base select-none">⚠️</span>
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={saveYear} className="mt-4 space-y-6">
              {/* Year details */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground">
                    السنة (مثال: 2027/2028)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="2027/2028"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    className="mt-1 flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    صيغة السنة: عام/عام (مثال: 2027/2028)
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground">
                    تاريخ بداية السنة
                  </label>
                  <input
                    type="date"
                    required
                    value={startsOn}
                    onChange={(e) => setStartsOn(e.target.value)}
                    className="mt-1 flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground">
                    تاريخ نهاية السنة
                  </label>
                  <input
                    type="date"
                    required
                    value={endsOn}
                    onChange={(e) => setEndsOn(e.target.value)}
                    className="mt-1 flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
              </div>

              {/* Terms */}
              <div className="space-y-3">
                <h3 className="font-semibold text-foreground">الفصول الدراسية</h3>
                {terms.map((t, idx) => (
                  <div
                    key={t.term}
                    className="rounded-xl border border-border bg-muted/50 p-4 space-y-3"
                  >
                    <span className="font-medium text-primary">{TERM_NAMES[t.term]}</span>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                      <div>
                        <label className="block text-xs text-muted-foreground">بداية الفصل</label>
                        <input
                          type="date"
                          required
                          value={t.startsOn}
                          onChange={(e) => handleTermChange(idx, 'startsOn', e.target.value)}
                          className="mt-1 flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs shadow-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-muted-foreground">نهاية الفصل</label>
                        <input
                          type="date"
                          required
                          value={t.endsOn}
                          onChange={(e) => handleTermChange(idx, 'endsOn', e.target.value)}
                          className="mt-1 flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs shadow-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-muted-foreground">بداية الامتحانات</label>
                        <input
                          type="date"
                          value={t.examStartsOn || ''}
                          onChange={(e) => handleTermChange(idx, 'examStartsOn', e.target.value)}
                          className="mt-1 flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs shadow-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-muted-foreground">نهاية الامتحانات</label>
                        <input
                          type="date"
                          value={t.examEndsOn || ''}
                          onChange={(e) => handleTermChange(idx, 'examEndsOn', e.target.value)}
                          className="mt-1 flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs shadow-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Holidays */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-foreground">العطل الرسمية</h3>
                  <button
                    type="button"
                    onClick={addHoliday}
                    className="inline-flex h-7 items-center justify-center rounded-md border border-input bg-background px-2.5 text-xs font-medium hover:bg-muted transition-colors"
                  >
                    + إضافة عطلة
                  </button>
                </div>

                {holidays.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">لا توجد عطل مضافة</p>
                ) : (
                  <div className="space-y-2">
                    {holidays.map((h, hIdx) => (
                      <div
                        key={hIdx}
                        className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-background p-3"
                      >
                        <div className="flex-1 min-w-[150px]">
                          <input
                            type="text"
                            required
                            placeholder="اسم العطلة (مثل: عطلة الشتاء)"
                            value={h.label}
                            onChange={(e) => updateHoliday(hIdx, 'label', e.target.value)}
                            className="flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs shadow-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          />
                        </div>
                        <div>
                          <input
                            type="date"
                            required
                            value={h.startsOn}
                            onChange={(e) => updateHoliday(hIdx, 'startsOn', e.target.value)}
                            className="flex h-8 rounded-md border border-input bg-background px-2 py-1 text-xs shadow-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          />
                        </div>
                        <div>
                          <input
                            type="date"
                            required
                            value={h.endsOn}
                            onChange={(e) => updateHoliday(hIdx, 'endsOn', e.target.value)}
                            className="flex h-8 rounded-md border border-input bg-background px-2 py-1 text-xs shadow-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeHoliday(hIdx)}
                          className="text-xs text-destructive hover:underline"
                        >
                          حذف
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-4 text-sm text-muted-foreground hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-9 items-center justify-center rounded-md bg-primary text-primary-foreground px-5 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  {saving ? 'جاري الحفظ…' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
