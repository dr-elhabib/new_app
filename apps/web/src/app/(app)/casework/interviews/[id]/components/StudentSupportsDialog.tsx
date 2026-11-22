'use client';

import { BookOpen, Search, Plus, X, ArrowUpLeft } from 'lucide-react';
import type { SupportStudentDto } from '@oriachad/shared';

interface StudentSupportsDialogProps {
  open: boolean;
  onClose: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  showAddNew: boolean;
  setShowAddNew: (show: boolean | ((prev: boolean) => boolean)) => void;
  newNameAr: string;
  setNewNameAr: (name: string) => void;
  newUrl: string;
  setNewUrl: (url: string) => void;
  newFileType: string;
  setNewFileType: (type: string) => void;
  newError: string | null;
  creatingNew: boolean;
  onCreateNew: (e: React.FormEvent) => void;
  loadingAdmin: boolean;
  filteredAdminSupports: SupportStudentDto[];
  selectedIds: string[];
  onToggleSelect: (id: number) => void;
  onConfirmSave: () => void;
}

export function StudentSupportsDialog({
  open,
  onClose,
  searchQuery,
  setSearchQuery,
  showAddNew,
  setShowAddNew,
  newNameAr,
  setNewNameAr,
  newUrl,
  setNewUrl,
  newFileType,
  setNewFileType,
  newError,
  creatingNew,
  onCreateNew,
  loadingAdmin,
  filteredAdminSupports,
  selectedIds,
  onToggleSelect,
  onConfirmSave,
}: StudentSupportsDialogProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
    >
      <div className="relative w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-100 flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200 text-start">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <BookOpen className="size-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">سندات التلميذ المعتمدة</h3>
              <p className="text-[11px] text-slate-500">
                اختر السندات المناسبة للتلميذ من الدليل أو أضف سنداً جديداً
              </p>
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
                placeholder="بحث في سندات التلميذ..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 ps-3 pe-9 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAddNew((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors shrink-0 cursor-pointer ${
                showAddNew
                  ? 'bg-slate-100 text-slate-700 border-slate-200'
                  : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
              }`}
            >
              <Plus className="size-3.5" />
              <span>{showAddNew ? 'إلغاء الإضافة' : 'إضافة سند جديد'}</span>
            </button>
          </div>

          {/* Add New Support Student Form */}
          {showAddNew && (
            <form
              onSubmit={onCreateNew}
              className="rounded-xl border border-blue-200/90 bg-blue-50/40 p-4 space-y-3"
            >
              <div className="flex items-center justify-between pb-1 border-b border-blue-100">
                <span className="text-xs font-bold text-blue-900">إضافة سند تلميذ جديد خاص بك</span>
                <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md font-semibold">
                  خاص بك فقط حتى تعتمده الإدارة
                </span>
              </div>

              {newError && (
                <div className="text-[11px] text-red-600 bg-red-50 border border-red-200 rounded-lg p-2 font-medium">
                  {newError}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-700">اسم السند الإرشادي *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: مطوية مهارات التعامل مع قلق الامتحان"
                  value={newNameAr}
                  onChange={(e) => setNewNameAr(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700">رابط الملف أو الصفحة (اختياري)</label>
                  <input
                    type="text"
                    placeholder="https://... أو /files/..."
                    dir="ltr"
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 font-mono placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700">نوع الملف</label>
                  <select
                    value={newFileType}
                    onChange={(e) => setNewFileType(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="PDF">PDF</option>
                    <option value="DOCX">DOCX</option>
                    <option value="URL">رابط صفحة</option>
                    <option value="GUIDE">دليل مطبوع</option>
                  </select>
                </div>
              </div>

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
                  {creatingNew ? 'جاري الحفظ…' : 'حفظ السند وإضافته'}
                </button>
              </div>
            </form>
          )}

          {/* Supports Catalog Checklist */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500 pb-1">
              <span>اختر من القائمة المتاحة ({filteredAdminSupports.length}):</span>
              <span className="font-semibold text-blue-600">
                {selectedIds.length} محدد
              </span>
            </div>

            {loadingAdmin ? (
              <div className="py-8 text-center text-xs text-slate-400">
                جاري تحميل السندات المعتمدة…
              </div>
            ) : filteredAdminSupports.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                لا توجد سندات مطابقة لبحثك.
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pe-1">
                {filteredAdminSupports.map((s) => {
                  const isChecked = selectedIds.includes(String(s.id));
                  return (
                    <label
                      key={s.id}
                      className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                        isChecked
                          ? 'border-blue-400 bg-blue-50/50 shadow-2xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => onToggleSelect(s.id)}
                          className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="rounded bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.2 text-[9px] font-bold font-mono">
                              {s.fileType || 'PDF'}
                            </span>
                            <span className="font-semibold text-slate-800">{s.nameAr}</span>
                            {s.isPublished === false && (
                              <span className="rounded bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.2 text-[9px] font-semibold">
                                خاص بك (غير معتمد بعد)
                              </span>
                            )}
                          </div>
                          {s.url && (
                            <span className="text-[10px] text-slate-400 font-mono block truncate" dir="ltr">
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
                          className="text-[10px] font-semibold text-blue-600 hover:underline flex items-center gap-0.5 shrink-0 me-1"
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
            تم تحديد <b className="text-slate-800">{selectedIds.length}</b> سند للتلميذ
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
              onClick={onConfirmSave}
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
