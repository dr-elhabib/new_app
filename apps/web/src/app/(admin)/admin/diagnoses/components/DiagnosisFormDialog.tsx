'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ClipboardCheck,
  Compass,
  FileText,
  GraduationCap,
  Info,
  Layers,
  Pencil,
  Stethoscope,
  UserRound,
  X,
} from 'lucide-react';
import type {
  CreateDiagnosisInput,
  DiagnosisCategoryDto,
  DiagnosisView,
} from '@oriachad/shared';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { SearchSelection } from '@/components/ui/form';
import { toast } from '@/components/ui/use-toast';
import { OdooInput, OdooTextarea } from '@/components/odoo/inputs';
import { adminDiagnosesService } from '@/services/admin-diagnoses.service';
import {
  diagnosisResourcesService,
  type ResourceCategoryType,
} from '@/services/diagnosis-resources.service';

interface ResourceOption {
  id: number;
  nameAr: string;
}

interface ResourceCategoryConfig {
  key: ResourceCategoryType;
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  emptySelectedText: string;
  iconBg: string;
  iconText: string;
  badgeActive: string;
  itemBg: string;
  itemBorder: string;
}

const RESOURCE_CATEGORIES: readonly ResourceCategoryConfig[] = [
  {
    key: 'student',
    label: 'دعامات التلميذ',
    placeholder: 'ابحث واختر من دعامات التلميذ...',
    searchPlaceholder: 'بحث في دعامات التلميذ...',
    emptyText: 'لا توجد دعامات تلميذ متاحة في النظام',
    emptySelectedText: 'لم يتم تحديد عناصر من دعامات التلميذ بعد',
    iconBg: 'bg-sky-50',
    iconText: 'text-sky-600',
    badgeActive: 'bg-sky-600 text-white',
    itemBg: 'bg-sky-50/70',
    itemBorder: 'border-sky-200/80',
  },
  {
    key: 'counselor',
    label: 'دعامات المستشار',
    placeholder: 'ابحث واختر من دعامات المستشار...',
    searchPlaceholder: 'بحث في دعامات المستشار...',
    emptyText: 'لا توجد دعامات مستشار متاحة في النظام',
    emptySelectedText: 'لم يتم تحديد عناصر من دعامات المستشار بعد',
    iconBg: 'bg-violet-50',
    iconText: 'text-violet-600',
    badgeActive: 'bg-violet-600 text-white',
    itemBg: 'bg-violet-50/70',
    itemBorder: 'border-violet-200/80',
  },
  {
    key: 'procedure',
    label: 'الإجراءات المطلوبة',
    placeholder: 'ابحث واختر من الإجراءات المطلوبة...',
    searchPlaceholder: 'بحث في الإجراءات المطلوبة...',
    emptyText: 'لا توجد إجراءات متاحة في النظام',
    emptySelectedText: 'لم يتم تحديد عناصر من الإجراءات المطلوبة بعد',
    iconBg: 'bg-amber-50',
    iconText: 'text-amber-600',
    badgeActive: 'bg-amber-600 text-white',
    itemBg: 'bg-amber-50/70',
    itemBorder: 'border-amber-200/80',
  },
  {
    key: 'direction',
    label: 'التوجيهات',
    placeholder: 'ابحث واختر من التوجيهات...',
    searchPlaceholder: 'بحث في التوجيهات...',
    emptyText: 'لا توجد توجيهات متاحة في النظام',
    emptySelectedText: 'لم يتم تحديد عناصر من التوجيهات بعد',
    iconBg: 'bg-emerald-50',
    iconText: 'text-emerald-600',
    badgeActive: 'bg-emerald-600 text-white',
    itemBg: 'bg-emerald-50/70',
    itemBorder: 'border-emerald-200/80',
  },
];

const EMPTY_RESOURCES: Record<ResourceCategoryType, ResourceOption[]> = {
  student: [],
  counselor: [],
  procedure: [],
  direction: [],
};

const EMPTY_SELECTED_IDS: Record<ResourceCategoryType, string[]> = {
  student: [],
  counselor: [],
  procedure: [],
  direction: [],
};

export interface DiagnosisFormDialogProps {
  open: boolean;
  onClose: () => void;
  diagnosis: DiagnosisView | null;
  onSuccess: (message: string, hasPartialLinkError?: boolean) => void;
}

/**
 * Self-contained 2-step modal for creating or editing an official diagnosis
 * and linking its resource catalogs (student supports, counselor supports,
 * required procedures, and directions).
 */
export function DiagnosisFormDialog({
  open,
  onClose,
  diagnosis,
  onSuccess,
}: DiagnosisFormDialogProps) {
  const isEditing = diagnosis !== null;

  const [activeTab, setActiveTab] = useState<'basic' | 'resources'>('basic');
  const [categoryId, setCategoryId] = useState<string>('');
  const [titleAr, setTitleAr] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [selectedIds, setSelectedIds] =
    useState<Record<ResourceCategoryType, string[]>>(EMPTY_SELECTED_IDS);

  const [availableResources, setAvailableResources] =
    useState<Record<ResourceCategoryType, ResourceOption[]>>(EMPTY_RESOURCES);
  const [catalogCategories, setCatalogCategories] = useState<DiagnosisCategoryDto[]>([]);
  const [resourcesLoaded, setResourcesLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  // Reset form fields whenever the modal opens or target diagnosis changes.
  useEffect(() => {
    if (!open) return;
    setActiveTab('basic');

    if (diagnosis) {
      if (diagnosis.categoryId) {
        setCategoryId(String(diagnosis.categoryId));
      } else {
        const matched = catalogCategories.find(
          (c) => c.nameAr === diagnosis.categoryAr,
        );
        setCategoryId(matched ? String(matched.id) : '');
      }
      setTitleAr(diagnosis.titleAr);
      setDescriptionAr(diagnosis.descriptionAr ?? '');
      setSelectedIds({
        student: (diagnosis.supportStudents ?? []).map((s) => String(s.id)),
        counselor: (diagnosis.supportCounselors ?? []).map((s) => String(s.id)),
        procedure: (diagnosis.requiredProcedures ?? []).map((p) => String(p.id)),
        direction: (diagnosis.directionSheds ?? []).map((d) => String(d.id)),
      });
    } else {
      setCategoryId('');
      setTitleAr('');
      setDescriptionAr('');
      setSelectedIds(EMPTY_SELECTED_IDS);
    }
  }, [open, diagnosis, catalogCategories]);

  // Lazy-load resource catalogs and diagnosis categories only when the dialog opens.
  useEffect(() => {
    if (!open || resourcesLoaded) return;
    let cancelled = false;

    Promise.all([
      Promise.all(
        RESOURCE_CATEGORIES.map((cat) =>
          diagnosisResourcesService
            .list(cat.key)
            .then((items): [ResourceCategoryType, ResourceOption[]] => [
              cat.key,
              items.map((item) => ({ id: item.id, nameAr: item.nameAr })),
            ])
            .catch((): [ResourceCategoryType, ResourceOption[]] => [cat.key, []]),
        ),
      ),
      diagnosisResourcesService
        .listCategories()
        .catch((): DiagnosisCategoryDto[] => []),
    ]).then(([entries, cats]) => {
      if (cancelled) return;
      const next = { ...EMPTY_RESOURCES };
      for (const [key, items] of entries) {
        next[key] = items;
      }
      setAvailableResources(next);
      setCatalogCategories(cats);
      setResourcesLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, [open, resourcesLoaded]);

  const categoryOptions = useMemo(() => {
    const opts = catalogCategories.map((c) => ({
      value: String(c.id),
      label: c.nameAr,
      description: c.description ?? undefined,
    }));
    // Fallback option if editing a legacy diagnosis whose category isn't in catalog yet
    if (
      diagnosis &&
      !categoryId &&
      diagnosis.categoryAr &&
      !catalogCategories.some((c) => c.nameAr === diagnosis.categoryAr)
    ) {
      opts.unshift({
        value: `__legacy__:${diagnosis.categoryAr}`,
        label: diagnosis.categoryAr,
        description: 'فئة غير مسجلة في الدليل',
      });
    }
    return opts;
  }, [catalogCategories, diagnosis, categoryId]);

  const selectedCategory = useMemo(
    () => catalogCategories.find((c) => String(c.id) === categoryId) ?? null,
    [catalogCategories, categoryId],
  );

  const effectiveCategoryAr =
    selectedCategory?.nameAr ??
    (categoryId.startsWith('__legacy__:')
      ? categoryId.slice('__legacy__:'.length)
      : '');

  const totalLinkedResources = useMemo(
    () =>
      Object.values(selectedIds).reduce((sum, list) => sum + list.length, 0),
    [selectedIds],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveCategoryAr || !titleAr.trim()) return;
    setSaving(true);

    try {
      const preservedSupports = diagnosis
        ? diagnosis.supports
            .filter((s) => s.origin === 'OFFICIAL')
            .map((s) => ({
              key: s.key,
              titleAr: s.titleAr,
              bodyAr: s.bodyAr ?? '',
            }))
        : [];

      const payload: CreateDiagnosisInput = {
        categoryId: selectedCategory ? selectedCategory.id : null,
        categoryAr: effectiveCategoryAr,
        titleAr: titleAr.trim(),
        descriptionAr: descriptionAr.trim() || null,
        supports: preservedSupports,
      };

      let savedId = diagnosis?.id ?? null;
      if (diagnosis) {
        await adminDiagnosesService.update(diagnosis.id, payload);
      } else {
        const created = await adminDiagnosesService.create(payload);
        savedId = created.id;
      }

      let hasPartialLinkError = false;
      if (savedId) {
        const results = await Promise.allSettled(
          RESOURCE_CATEGORIES.map((cat) =>
            diagnosisResourcesService.setForDiagnosis(savedId, cat.key, {
              ids: selectedIds[cat.key].map(Number),
            }),
          ),
        );
        hasPartialLinkError = results.some((r) => r.status === 'rejected');
      }

      const successMsg = hasPartialLinkError
        ? 'حُفظ التشخيص، لكن تعذّر ربط بعض السندات والإجراءات. أعد الحفظ للمحاولة مجددًا.'
        : isEditing
          ? 'تم تحديث التشخيص وزيادة رقم الإصدار بنجاح.'
          : 'تم إنشاء التشخيص الرسمي بنجاح.';

      onSuccess(successMsg, hasPartialLinkError);
      onClose();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل حفظ التشخيص.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const isMissingRequired = !effectiveCategoryAr || !titleAr.trim();

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-4xl lg:max-w-5xl p-0 flex flex-col max-h-[88vh] overflow-hidden gap-0">
        {/* Header */}
        <DialogHeader className="px-6 py-4 pe-12 border-b border-slate-100 bg-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              {isEditing ? (
                <Pencil className="size-4" aria-hidden="true" />
              ) : (
                <Stethoscope className="size-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <DialogTitle className="text-base sm:text-lg font-bold text-slate-900 leading-normal">
                  {isEditing ? 'تعديل التشخيص الرسمي' : 'إنشاء تشخيص رسمي جديد'}
                </DialogTitle>
                {isEditing && diagnosis && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-mono font-medium">
                    v{diagnosis.version}
                  </span>
                )}
              </div>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                {isEditing
                  ? 'تحديث بيانات التشخيص وإدارته في الدليل الرسمي للدعم والإرشاد'
                  : 'إضافة تشخيص جديد وضبط معايير الدعم والإجراءات والتوجيهات الملحقة به'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Step Tabs */}
        <div
          role="tablist"
          aria-label="خطوات إعداد التشخيص"
          className="grid grid-cols-2 border-b border-slate-200 bg-white px-6 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'basic'}
            onClick={() => setActiveTab('basic')}
            className={`py-3 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'basic'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span
              className={`size-5 rounded-full text-[11px] font-bold inline-flex items-center justify-center ${
                activeTab === 'basic'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              1
            </span>
            <FileText className="size-3.5" aria-hidden="true" />
            <span>المعلومات الأساسية</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'resources'}
            onClick={() => setActiveTab('resources')}
            className={`py-3 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'resources'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span
              className={`size-5 rounded-full text-[11px] font-bold inline-flex items-center justify-center ${
                activeTab === 'resources'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              2
            </span>
            <Layers className="size-3.5" aria-hidden="true" />
            <span>الموارد الملحقة</span>
            <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 text-slate-700 tabular-nums">
              {totalLinkedResources}
            </span>
          </button>
        </div>

        {/* Form Body + Footer */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col flex-1 overflow-hidden min-h-0 bg-white"
        >
          <div className="px-6 py-5 overflow-y-auto flex-1 min-h-0">
            {activeTab === 'basic' ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800 block">
                        الفئة الرئيسية <span className="text-red-500">*</span>
                      </span>
                      <Link
                        href="/admin/diagnosis-resources"
                        className="text-[11px] text-primary hover:underline font-medium"
                      >
                        إدارة فئات التشخيص
                      </Link>
                    </div>
                    <SearchSelection
                      mode="single"
                      variant="dropdown"
                      value={
                        categoryId ||
                        (diagnosis && !diagnosis.categoryId
                          ? `__legacy__:${diagnosis.categoryAr}`
                          : undefined)
                      }
                      onChange={(val) => setCategoryId(val ? String(val) : '')}
                      options={categoryOptions}
                      placeholder="ابحث واختر فئة التشخيص..."
                      searchPlaceholder="بحث في فئات التشخيص..."
                      emptyText="لا توجد فئات مسجلة. أضفها من موارد التشخيص والدعم."
                      noResultsText="لا توجد فئة مطابقة للبحث"
                    />
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="diag-title"
                      className="text-xs font-semibold text-slate-800 block"
                    >
                      عنوان التشخيص <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Stethoscope
                        className="size-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none z-10"
                        aria-hidden="true"
                      />
                      <OdooInput
                        id="diag-title"
                        type="text"
                        value={titleAr}
                        onChange={(e) => setTitleAr(e.target.value)}
                        onClear={() => setTitleAr('')}
                        placeholder="مثال: صعوبة استيعاب الرياضيات"
                        className="ps-9"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="diag-description"
                      className="text-xs font-semibold text-slate-800"
                    >
                      الوصف التفصيلي{' '}
                      <span className="text-slate-400 font-normal">(اختياري)</span>
                    </label>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {descriptionAr.length} حرف
                    </span>
                  </div>
                  <OdooTextarea
                    id="diag-description"
                    rows={4}
                    value={descriptionAr}
                    onChange={(e) => setDescriptionAr(e.target.value)}
                    onClear={() => setDescriptionAr('')}
                    placeholder="الوصف التفصيلي لحالة التلميذ أو المؤشرات السلوكية والتربوية المميزة لهذا التشخيص..."
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 text-slate-600">
                    <Info className="size-4 text-slate-400 shrink-0" aria-hidden="true" />
                    ابحث واختر الدعامات والإجراءات والتوجيهات التي ستظهر تلقائياً للمستشار عند اختيار هذا التشخيص.
                  </span>
                  <span className="font-semibold text-slate-800 tabular-nums">
                    {totalLinkedResources} موارد محددة
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {RESOURCE_CATEGORIES.map((cat) => {
                    const selected = selectedIds[cat.key];
                    const options = availableResources[cat.key];
                    const optionById = new Map(
                      options.map((o) => [String(o.id), o.nameAr]),
                    );
                    const Icon =
                      cat.key === 'student'
                        ? GraduationCap
                        : cat.key === 'counselor'
                          ? UserRound
                          : cat.key === 'procedure'
                            ? ClipboardCheck
                            : Compass;

                    return (
                      <div
                        key={cat.key}
                        className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 flex flex-col"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900">
                            <span
                              className={`size-7 rounded-lg inline-flex items-center justify-center ${cat.iconBg} ${cat.iconText}`}
                            >
                              <Icon className="size-4" aria-hidden="true" />
                            </span>
                            {cat.label}
                          </span>
                          <div className="flex items-center gap-2">
                            {selected.length > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedIds((prev) => ({
                                    ...prev,
                                    [cat.key]: [],
                                  }))
                                }
                                className="text-[11px] text-slate-400 hover:text-red-600 transition-colors"
                              >
                                مسح
                              </button>
                            )}
                            <span
                              className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold tabular-nums ${
                                selected.length > 0
                                  ? cat.badgeActive
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {selected.length} محددة
                            </span>
                          </div>
                        </div>

                        <SearchSelection
                          mode="multiple"
                          variant="dropdown"
                          hideTags
                          clearable={false}
                          value={selected}
                          onChange={(vals) =>
                            setSelectedIds((prev) => ({
                              ...prev,
                              [cat.key]: (vals || []).map(String),
                            }))
                          }
                          options={options.map((o) => ({
                            value: String(o.id),
                            label: o.nameAr,
                          }))}
                          placeholder={cat.placeholder}
                          searchPlaceholder={cat.searchPlaceholder}
                          emptyText={cat.emptyText}
                          noResultsText="لا توجد نتائج مطابقة للبحث"
                        />

                        {selected.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 py-4 px-3 text-center text-[11px] text-slate-400">
                            {cat.emptySelectedText}
                          </div>
                        ) : (
                          <ul className="space-y-1.5 max-h-40 overflow-y-auto">
                            {selected.map((id) => {
                              const label = optionById.get(id) ?? `#${id}`;
                              return (
                                <li
                                  key={id}
                                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${cat.itemBg} ${cat.itemBorder}`}
                                >
                                  <span className="font-medium text-slate-800 leading-snug">
                                    {label}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedIds((prev) => ({
                                        ...prev,
                                        [cat.key]: prev[cat.key].filter(
                                          (x) => x !== id,
                                        ),
                                      }))
                                    }
                                    aria-label={`إزالة ${label}`}
                                    className="text-slate-400 hover:text-red-600 p-0.5 rounded transition-colors shrink-0"
                                  >
                                    <X className="size-3.5" aria-hidden="true" />
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
            <span className="text-xs text-slate-500 text-center sm:text-start">
              <span className="text-red-500">*</span> الحقول المطلوبة: الفئة الرئيسية وعنوان التشخيص
            </span>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving || isMissingRequired}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-45 transition-colors shadow-xs"
              >
                <Check className="size-3.5" aria-hidden="true" />
                <span>
                  {saving
                    ? 'جاري الحفظ…'
                    : isEditing
                      ? 'حفظ التعديلات'
                      : 'إنشاء التشخيص'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
