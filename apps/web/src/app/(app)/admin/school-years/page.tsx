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
import { OdooEmptyState, OdooInput } from '@/components/odoo/inputs';
import { OdooGroup, OdooSeparator } from '@/components/odoo/layout';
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
  order: number;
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
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL');
  const [sortBy, setSortBy] = useState<string>('order');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [label, setLabel] = useState('');
  const [order, setOrder] = useState<number>(0);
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
    const params = new URLSearchParams();
    if (statusFilter !== 'ALL') params.set('status', statusFilter);
    if (search.trim()) params.set('q', search.trim());
    if (sortBy) params.set('sortBy', sortBy);
    if (sortOrder) params.set('sortOrder', sortOrder);
    const qs = params.toString() ? `?${params.toString()}` : '';

    apiFetch<SchoolYearRow[]>(`/admin/school-years${qs}`)
      .then(setYears)
      .catch((err) => setError(err.message || 'فشل تحميل السنوات الدراسية'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadYears();
  }, [statusFilter, search, sortBy, sortOrder]);

  const openCreateModal = () => {
    setEditingId(null);
    setLabel('');
    setOrder(years.length > 0 ? Math.max(...years.map((y) => y.order ?? 0)) + 1 : 1);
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
    setOrder(y.order ?? 0);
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
      order,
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
      key: 'order',
      label: 'الترتيب',
      sortable: true,
      render: (_val, y) => <span className="font-semibold tabular-nums text-foreground">{y.order}</span>,
    },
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

  const filteredYears = years;

  return (
    <div className="space-y-6">
      <ControlPanel
        breadcrumbs={[{ label: 'الإدارة', href: '/admin' }, { label: 'السنوات الدراسية' }]}
        title="السنوات الدراسية"
        subtitle="إدارة المواسم الدراسية، الفصول، العطل وتواريخ الامتحانات الرسمية"
        searchPlaceholder="بحث بالسنة الدراسية…"
        searchQuery={search}
        onSearchChange={setSearch}
        filterOptions={[
          { id: 'PUBLISHED', label: 'منشورة', active: statusFilter === 'PUBLISHED' },
          { id: 'DRAFT', label: 'قيد الإعداد (مسودة)', active: statusFilter === 'DRAFT' },
        ]}
        onFilterToggle={(id) => {
          setStatusFilter((prev) => (prev === id ? 'ALL' : (id as 'PUBLISHED' | 'DRAFT')));
        }}
        activeFilters={
          statusFilter !== 'ALL'
            ? [
                {
                  id: statusFilter,
                  label: statusFilter === 'PUBLISHED' ? 'منشورة' : 'قيد الإعداد',
                },
              ]
            : []
        }
        onFilterRemove={() => setStatusFilter('ALL')}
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
      ) : filteredYears.length === 0 ? (
        <OdooEmptyState
          title="لا توجد سنوات دراسية مطابقة."
          description="قم بتعديل شروط البحث أو الفلترة، أو أضف سنة دراسية جديدة."
          actionLabel="+ إضافة سنة دراسية"
          onAction={openCreateModal}
        />
      ) : (
        <OdooListView<SchoolYearListItem>
          columns={columns}
          data={filteredYears.map((y) => ({ ...y, id: String(y.id) }))}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={(col, dir) => {
            setSortBy(col);
            setSortOrder(dir);
          }}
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
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-4xl lg:max-w-5xl h-[90vh] max-h-[840px] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                  {editingId ? '✎' : '+'}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-foreground">
                    {editingId ? 'تعديل السنة الدراسية' : 'إضافة سنة دراسية جديدة'}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    تحديد مواعيد الفصول الدراسية الثلاثة وفترات الامتحانات والعطل الرسمية المبرمجة.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={saveYear} className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="px-6 py-6 space-y-6 overflow-y-auto flex-1 min-h-0">
                {formError && (
                  <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive flex items-center gap-2 font-medium">
                    <span className="text-base select-none">⚠️</span>
                    <span>{formError}</span>
                  </div>
                )}

                {/* 1. Year details */}
                <OdooGroup title="البيانات العامة للسنة الدراسية" colSpan={2}>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 col-span-full">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">
                        السنة الدراسية <span className="text-destructive">*</span>
                      </label>
                      <OdooInput
                        type="text"
                        required
                        placeholder="2027/2028"
                        value={label}
                        onChange={(e) => setLabel(e.target.value)}
                        onClear={() => setLabel('')}
                      />
                      <p className="text-[11px] text-muted-foreground">صيغة السنة: عام/عام (مثال: 2027/2028)</p>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">
                        الترتيب <span className="text-destructive">*</span>
                      </label>
                      <input
                        type="number"
                        required
                        value={order}
                        onChange={(e) => setOrder(Number(e.target.value))}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      />
                      <p className="text-[11px] text-muted-foreground">ترتيب زمني تصاعدي (1, 2, ...)</p>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">
                        تاريخ بداية السنة <span className="text-destructive">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={startsOn}
                        onChange={(e) => setStartsOn(e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">
                        تاريخ نهاية السنة <span className="text-destructive">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={endsOn}
                        onChange={(e) => setEndsOn(e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      />
                    </div>
                  </div>
                </OdooGroup>

                <OdooSeparator />

                {/* 2. Terms */}
                <OdooGroup title="الفصول الدراسية الثلاثة" colSpan={2}>
                  <div className="space-y-3 col-span-full">
                    {terms.map((t, idx) => (
                      <div
                        key={t.term}
                        className="rounded-xl border border-border bg-card/60 p-4 space-y-3 shadow-2xs"
                      >
                        <span className="font-bold text-xs px-2.5 py-0.5 rounded-full bg-primary/10 text-primary inline-block">
                          {TERM_NAMES[t.term]}
                        </span>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                          <div className="space-y-1">
                            <label className="block text-xs font-medium text-muted-foreground">بداية الفصل</label>
                            <input
                              type="date"
                              required
                              value={t.startsOn}
                              onChange={(e) => handleTermChange(idx, 'startsOn', e.target.value)}
                              className="flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs shadow-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-xs font-medium text-muted-foreground">نهاية الفصل</label>
                            <input
                              type="date"
                              required
                              value={t.endsOn}
                              onChange={(e) => handleTermChange(idx, 'endsOn', e.target.value)}
                              className="flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs shadow-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-xs font-medium text-muted-foreground">بداية الامتحانات</label>
                            <input
                              type="date"
                              value={t.examStartsOn || ''}
                              onChange={(e) => handleTermChange(idx, 'examStartsOn', e.target.value)}
                              className="flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs shadow-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-xs font-medium text-muted-foreground">نهاية الامتحانات</label>
                            <input
                              type="date"
                              value={t.examEndsOn || ''}
                              onChange={(e) => handleTermChange(idx, 'examEndsOn', e.target.value)}
                              className="flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs shadow-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </OdooGroup>

                <OdooSeparator />

                {/* 3. Holidays */}
                <OdooGroup title="العطل الرسمية المبرمجة" colSpan={2}>
                  <div className="space-y-3 col-span-full">
                    <div className="flex items-center justify-between pb-1">
                      <button
                        type="button"
                        onClick={addHoliday}
                        className="inline-flex h-8 items-center justify-center rounded-lg border border-input bg-card px-3 text-xs font-semibold hover:bg-muted transition-colors shadow-2xs"
                      >
                        + إضافة عطلة
                      </button>
                      <span className="text-xs text-muted-foreground">
                        عدد العطل المسجلة: <strong className="text-foreground tabular-nums">{holidays.length}</strong>
                      </span>
                    </div>

                    {holidays.length === 0 ? (
                      <p className="text-xs text-muted-foreground italic bg-muted/20 p-3 rounded-lg border border-dashed border-border text-center">
                        لا توجد عطل رسمية مضافة بعد.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {holidays.map((h, hIdx) => (
                          <div
                            key={hIdx}
                            className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-2xs"
                          >
                            <div className="flex-1 min-w-[180px]">
                              <OdooInput
                                type="text"
                                required
                                placeholder="اسم العطلة (مثل: عطلة الشتاء)"
                                value={h.label}
                                onChange={(e) => updateHoliday(hIdx, 'label', e.target.value)}
                                onClear={() => updateHoliday(hIdx, 'label', '')}
                              />
                            </div>
                            <div className="w-36">
                              <input
                                type="date"
                                required
                                value={h.startsOn}
                                onChange={(e) => updateHoliday(hIdx, 'startsOn', e.target.value)}
                                className="flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-xs shadow-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                              />
                            </div>
                            <div className="w-36">
                              <input
                                type="date"
                                required
                                value={h.endsOn}
                                onChange={(e) => updateHoliday(hIdx, 'endsOn', e.target.value)}
                                className="flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-xs shadow-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => removeHoliday(hIdx)}
                              className="text-xs text-destructive hover:bg-destructive/10 px-2 py-1.5 rounded font-medium transition-colors"
                            >
                              حذف
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </OdooGroup>
              </div>

              {/* Pinned Modal Footer */}
              <div className="px-6 py-4 border-t border-border bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                <span className="text-xs text-muted-foreground text-center sm:text-start">
                  نشر السنة الدراسية يجعلها السنة النشطة المعتمدة في كافة سجلات المؤسسة.
                </span>
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-primary text-primary-foreground px-5 text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-xs"
                  >
                    {saving ? 'جاري الحفظ…' : 'حفظ السنة الدراسية'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
