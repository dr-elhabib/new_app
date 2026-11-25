'use client';

import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  User,
  ClipboardList,
  Compass,
  Search,
  Plus,
  X,
  ArrowUpLeft,
} from 'lucide-react';
import {
  diagnosisResourcesService,
  type CatalogItem,
  type ResourceCategoryType,
} from '@/services/diagnosis-resources.service';

export interface DiagnosisResourceSelectionDialogProps {
  open: boolean;
  onClose: () => void;
  category: ResourceCategoryType;
  initialSelectedIds: string[];
  fallbackItems?: CatalogItem[];
  onConfirm: (
    category: ResourceCategoryType,
    selectedIds: string[],
    newlyCreatedItems: CatalogItem[],
    selectedItems?: CatalogItem[],
  ) => void;
}

const CATEGORY_CONFIG: Record<
  ResourceCategoryType,
  {
    title: string;
    subtitle: string;
    icon: typeof BookOpen;
    searchPlaceholder: string;
    addNewBtnLabel: string;
    formTitle: string;
    hasUrl: boolean;
    namePlaceholder: string;
    nameLabel: string;
    badgeLabel: string;
    color: 'blue' | 'purple' | 'amber' | 'emerald';
  }
> = {
  student: {
    title: 'سندات التلميذ المعتمدة',
    subtitle: 'اختر السندات المناسبة للتلميذ من الدليل أو أضف سنداً جديداً',
    icon: BookOpen,
    searchPlaceholder: 'بحث في سندات التلميذ...',
    addNewBtnLabel: 'إضافة سند جديد',
    formTitle: 'إضافة سند تلميذ جديد خاص بك',
    hasUrl: true,
    namePlaceholder: 'مثال: مطوية مهارات التعامل مع قلق الامتحان',
    nameLabel: 'اسم السند الإرشادي *',
    badgeLabel: 'سند للتلميذ',
    color: 'blue',
  },
  counselor: {
    title: 'سندات المستشار المعتمدة',
    subtitle: 'اختر الأدلة والمراجع المناسبة للمستشار من الدليل أو أضف سنداً جديداً',
    icon: User,
    searchPlaceholder: 'بحث في سندات المستشار...',
    addNewBtnLabel: 'إضافة سند جديد',
    formTitle: 'إضافة سند مستشار جديد خاص بك',
    hasUrl: true,
    namePlaceholder: 'مثال: شبكة تشخيص صعوبات الانتباه والتركيز',
    nameLabel: 'اسم دليل/سند المستشار *',
    badgeLabel: 'سند للمستشار',
    color: 'purple',
  },
  procedure: {
    title: 'الإجراءات المطلوبة المعتمدة',
    subtitle: 'اختر الإجراءات المناسبة للحالة من الدليل أو أضف إجراءً جديداً',
    icon: ClipboardList,
    searchPlaceholder: 'بحث في الإجراءات المطلوبة...',
    addNewBtnLabel: 'إضافة إجراء جديد',
    formTitle: 'إضافة إجراء تدخلي مطلوب جديد',
    hasUrl: false,
    namePlaceholder: 'مثال: تنظيم جلسة إرشاد جماعي للمتفوقين دراسياً',
    nameLabel: 'نص الإجراء المطلوب *',
    badgeLabel: 'إجراء مطلوب',
    color: 'amber',
  },
  direction: {
    title: 'التوجيهات الإرشادية المعتمدة',
    subtitle: 'اختر التوجيهات الإرشادية المناسبة للحالة من الدليل أو أضف توجيهاً جديداً',
    icon: Compass,
    searchPlaceholder: 'بحث في التوجيهات الإرشادية...',
    addNewBtnLabel: 'إضافة توجيه جديد',
    formTitle: 'إضافة توجيه إرشادي جديد',
    hasUrl: false,
    namePlaceholder: 'مثال: تخصيص بيئة هادئة وثابتة للمراجعة المنزلية',
    nameLabel: 'نص التوجيه الإرشادي *',
    badgeLabel: 'توجيه إرشادي',
    color: 'emerald',
  },
};

export function DiagnosisResourceSelectionDialog({
  open,
  onClose,
  category,
  initialSelectedIds,
  fallbackItems,
  onConfirm,
}: DiagnosisResourceSelectionDialogProps) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [newlyCreated, setNewlyCreated] = useState<CatalogItem[]>([]);

  // Creation form state
  const [showAddNew, setShowAddNew] = useState(false);
  const [newNameAr, setNewNameAr] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newFileType, setNewFileType] = useState('PDF');
  const [creatingNew, setCreatingNew] = useState(false);
  const [newError, setNewError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedIds(initialSelectedIds);
    setSearchQuery('');
    setShowAddNew(false);
    setNewNameAr('');
    setNewUrl('');
    setNewFileType('PDF');
    setNewError(null);
    setNewlyCreated([]);

    setLoading(true);
    diagnosisResourcesService
      .list(category)
      .then(setItems)
      .catch(() => {
        setItems(fallbackItems ?? []);
      })
      .finally(() => setLoading(false));
  }, [open, category, initialSelectedIds, fallbackItems]);

  if (!open) return null;

  const cfg = CATEGORY_CONFIG[category];
  const Icon = cfg.icon;

  const colorStyles = {
    blue: {
      headerBg: 'bg-blue-50 text-blue-600 border-blue-100',
      btnActive: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100',
      formBorder: 'border-blue-200/90 bg-blue-50/40 border-blue-100',
      focusRing: 'focus:border-blue-500 focus:ring-blue-500',
      itemChecked: 'border-blue-400 bg-blue-50/50',
      checkText: 'text-blue-600',
      linkText: 'text-blue-600',
    },
    purple: {
      headerBg: 'bg-purple-50 text-purple-600 border-purple-100',
      btnActive: 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100',
      formBorder: 'border-purple-200/90 bg-purple-50/40 border-purple-100',
      focusRing: 'focus:border-purple-500 focus:ring-purple-500',
      itemChecked: 'border-purple-400 bg-purple-50/50',
      checkText: 'text-purple-600',
      linkText: 'text-purple-600',
    },
    amber: {
      headerBg: 'bg-amber-50 text-amber-600 border-amber-100',
      btnActive: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100',
      formBorder: 'border-amber-200/90 bg-amber-50/40 border-amber-100',
      focusRing: 'focus:border-amber-500 focus:ring-amber-500',
      itemChecked: 'border-amber-400 bg-amber-50/50',
      checkText: 'text-amber-600',
      linkText: 'text-amber-600',
    },
    emerald: {
      headerBg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
      btnActive: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
      formBorder: 'border-emerald-200/90 bg-emerald-50/40 border-emerald-100',
      focusRing: 'focus:border-emerald-500 focus:ring-emerald-500',
      itemChecked: 'border-emerald-400 bg-emerald-50/50',
      checkText: 'text-emerald-600',
      linkText: 'text-emerald-600',
    },
  }[cfg.color];

  const handleToggleSelect = (id: number) => {
    const idStr = String(id);
    setSelectedIds((prev) =>
      prev.includes(idStr) ? prev.filter((item) => item !== idStr) : [...prev, idStr],
    );
  };

  const handleCreateNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNameAr.trim()) {
      setNewError('يرجى إدخال اسم العنصر أو السند.');
      return;
    }
    setCreatingNew(true);
    setNewError(null);
    try {
      const nameAr = newNameAr.trim();
      // Student and counselor supports are files (url + type); procedures and directions are named only.
      const withFile = { nameAr, url: newUrl.trim() || undefined, fileType: newFileType || 'PDF' };
      const created =
        category === 'student'
          ? await diagnosisResourcesService.create('student', withFile)
          : category === 'counselor'
            ? await diagnosisResourcesService.create('counselor', withFile)
            : await diagnosisResourcesService.create(category, { nameAr });

      setItems((prev) => [created, ...prev]);
      const createdIdStr = String(created.id);
      setSelectedIds((prev) => (prev.includes(createdIdStr) ? prev : [...prev, createdIdStr]));
      setNewlyCreated((prev) => [created, ...prev]);

      setShowAddNew(false);
      setNewNameAr('');
      setNewUrl('');
      setNewFileType('PDF');
    } catch (err: unknown) {
      setNewError(err instanceof Error ? err.message : 'فشل إنشاء السند الجديد.');
    } finally {
      setCreatingNew(false);
    }
  };

  const handleConfirmSave = () => {
    const selectedItems = items.filter((item) => selectedIds.includes(String(item.id)));
    onConfirm(category, selectedIds, newlyCreated, selectedItems);
    onClose();
  };

  const filteredItems = items.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      item.nameAr.toLowerCase().includes(q) ||
      (item.url && item.url.toLowerCase().includes(q)) ||
      (item.fileType && item.fileType.toLowerCase().includes(q))
    );
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
    >
      <div className="relative w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-100 flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200 text-start" dir="rtl">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl border ${colorStyles.headerBg}`}
            >
              <Icon className="size-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{cfg.title}</h3>
              <p className="text-[11px] text-slate-500">{cfg.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Search bar & Add Button */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute end-3 top-2.5 size-4 text-slate-400 pointer-events-none" />
              <input
                type="search"
                placeholder={cfg.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full rounded-xl border border-slate-200 bg-white py-2 ps-3 pe-9 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 ${colorStyles.focusRing}`}
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAddNew((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors shrink-0 cursor-pointer ${
                showAddNew
                  ? 'bg-slate-100 text-slate-700 border-slate-200'
                  : colorStyles.btnActive
              }`}
            >
              <Plus className="size-3.5" />
              <span>{showAddNew ? 'إلغاء الإضافة' : cfg.addNewBtnLabel}</span>
            </button>
          </div>

          {/* Add New Item Form */}
          {showAddNew && (
            <form
              onSubmit={handleCreateNew}
              className={`rounded-xl border p-4 space-y-3 ${colorStyles.formBorder}`}
            >
              <div className="flex items-center justify-between pb-1 border-b border-slate-200/50">
                <span className="text-xs font-bold text-slate-900">
                  {cfg.formTitle}
                </span>
                {(category === 'student' || category === 'counselor') && (
                  <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md font-semibold">
                    خاص بك حتى تعتمده الإدارة
                  </span>
                )}
              </div>

              {newError && (
                <div className="text-[11px] text-red-600 bg-red-50 border border-red-200 rounded-lg p-2 font-medium">
                  {newError}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-700">
                  {cfg.nameLabel}
                </label>
                <input
                  type="text"
                  required
                  placeholder={cfg.namePlaceholder}
                  value={newNameAr}
                  onChange={(e) => setNewNameAr(e.target.value)}
                  className={`w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 ${colorStyles.focusRing}`}
                />
              </div>

              {cfg.hasUrl && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">
                      رابط الملف أو الصفحة (اختياري)
                    </label>
                    <input
                      type="text"
                      placeholder="https://... أو /files/..."
                      dir="ltr"
                      value={newUrl}
                      onChange={(e) => setNewUrl(e.target.value)}
                      className={`w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 font-mono placeholder-slate-400 focus:outline-none focus:ring-1 ${colorStyles.focusRing}`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">
                      نوع الملف
                    </label>
                    <select
                      value={newFileType}
                      onChange={(e) => setNewFileType(e.target.value)}
                      className={`w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 ${colorStyles.focusRing}`}
                    >
                      <option value="PDF">PDF</option>
                      <option value="DOCX">DOCX</option>
                      <option value="URL">رابط صفحة</option>
                      <option value="GUIDE">دليل مطبوع</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddNew(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creatingNew}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1E435A] text-xs font-bold text-white hover:bg-[#163345] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {creatingNew ? 'جاري الحفظ…' : 'حفظ وإضافة للمقابلة'}
                </button>
              </div>
            </form>
          )}

          {/* Catalog Checklist */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500 pb-1">
              <span>اختر من القائمة المتاحة ({filteredItems.length}):</span>
              <span className={`font-semibold ${colorStyles.linkText}`}>
                {selectedIds.length} محدد
              </span>
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs text-slate-400">
                جاري تحميل العناصر المعتمدة…
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                لا توجد عناصر مطابقة لبحثك.
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pe-1">
                {filteredItems.map((s) => {
                  const isChecked = selectedIds.includes(String(s.id));
                  return (
                    <label
                      key={s.id}
                      className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                        isChecked
                          ? `${colorStyles.itemChecked} shadow-2xs`
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSelect(s.id)}
                          className={`size-4 rounded border-slate-300 ${colorStyles.checkText} cursor-pointer`}
                        />
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {s.fileType && (
                              <span className="rounded bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.2 text-[9px] font-bold font-mono">
                                {s.fileType}
                              </span>
                            )}
                            <span className="font-semibold text-slate-800">
                              {s.nameAr}
                            </span>
                            {s.isPublished === false && (
                              <span className="rounded bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.2 text-[9px] font-semibold">
                                خاص بك (غير معتمد بعد)
                              </span>
                            )}
                          </div>
                          {s.url && (
                            <span
                              className="text-[10px] text-slate-400 font-mono block truncate"
                              dir="ltr"
                            >
                              {s.url}
                            </span>
                          )}
                        </div>
                      </div>

                      {s.url && (
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className={`text-[10px] font-semibold ${colorStyles.linkText} hover:underline flex items-center gap-0.5 shrink-0 me-1`}
                        >
                          معاينة <ArrowUpLeft className="size-3" />
                        </a>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/60">
          <span className="text-xs text-slate-500">
            تم تحديد <b className="text-slate-800">{selectedIds.length}</b> {cfg.badgeLabel}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              className="px-4 py-2 rounded-xl bg-[#1E435A] text-xs font-bold text-white hover:bg-[#163345] transition-colors shadow-xs cursor-pointer"
            >
              تأكيد الإضافة للمقابلة
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
