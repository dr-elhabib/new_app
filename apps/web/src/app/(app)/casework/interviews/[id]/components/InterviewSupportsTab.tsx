'use client';

import {
  BookOpen,
  User,
  Compass,
  ArrowUpLeft,
  X,
  Check,
  Save,
  SlidersHorizontal,
  Eye,
  Edit3,
  Sparkles,
  FileText,
  Globe,
  ClipboardList,
} from 'lucide-react';
import type {
  InterviewView,
  SupportStudentDto,
  SupportCounselorDto,
} from '@oriachad/shared';
import type { PreviewResourceItem } from './ResourcePreviewModal';

interface InterviewSupportsTabProps {
  interview: InterviewView;
  allAvailableSupportStudents: SupportStudentDto[];
  availableSupportCounselors: SupportCounselorDto[];
  tabSupportStudentIds: string[];
  tabSupportCounselorIds: string[];
  tabRequiredProcedureIds: string[];
  tabDirectionShedIds: string[];
  onToggleSupportStudent: (id: number) => void;
  onToggleSupportCounselor: (id: number) => void;
  onToggleRequiredProcedure: (id: number) => void;
  onToggleDirectionShed: (id: number) => void;
  onOpenStudentSupportsDialog: () => void;
  onRemoveSupportStudent?: (id: number) => void;
  onRemoveSupportCounselor?: (id: number) => void;
  onRemoveRequiredProcedure?: (id: number) => void;
  onRemoveDirectionShed?: (id: number) => void;
  activeDisplayMode: 'PREP' | 'ACTIVE';
  onToggleDisplayMode: () => void;
  onSaveSupports: () => void;
  savingSupports: boolean;
  totalSelectedSupports: number;
  onPreviewResource?: (item: PreviewResourceItem) => void;
}

const isPdfResource = (fileType?: string | null, url?: string | null) => {
  if (fileType?.toUpperCase() === 'PDF') return true;
  if (url && url.toLowerCase().endsWith('.pdf')) return true;
  return false;
};

const getResourceSubtitle = (
  name: string,
  isPdf: boolean,
  fallbackFileName?: string | null,
) => {
  if (fallbackFileName) return fallbackFileName;
  if (name.includes('وقت') || name.includes('مراجعة')) {
    return 'جدول أسبوعي قابل للطباعة لتنظيم ساعات المراجعة المنزلية';
  }
  if (name.includes('أسلوب') || name.includes('تعلم') || name.includes('تمرين')) {
    return 'استبيان تفاعلي سريع يساعد التلميذ على اكتشاف نمط تعلمه المفضل';
  }
  if (name.includes('دليل') || name.includes('إرشادية') || name.includes('معدل')) {
    return 'مرجع منهجي للمستشار يتضمن محاور الحوار والأسئلة التشخيصية';
  }
  if (name.includes('تحليل') || name.includes('نتائج') || name.includes('مواد')) {
    return 'عرض تحليلي لمعدلات القسم ومقارنة أداء التلميذ في المواد الأساسية';
  }
  return isPdf
    ? 'وثيقة مرجعية قابلة للمعاينة والطباعة'
    : 'رابط ومورد تفاعلي معتمد في الجلسة الإرشادية';
};

export function InterviewSupportsTab({
  interview,
  allAvailableSupportStudents,
  availableSupportCounselors,
  tabSupportStudentIds,
  tabSupportCounselorIds,
  tabRequiredProcedureIds,
  tabDirectionShedIds,
  onToggleSupportStudent,
  onToggleSupportCounselor,
  onToggleRequiredProcedure,
  onToggleDirectionShed,
  onOpenStudentSupportsDialog,
  onRemoveSupportStudent,
  onRemoveSupportCounselor,
  activeDisplayMode,
  onToggleDisplayMode,
  onSaveSupports,
  savingSupports,
  totalSelectedSupports,
  onPreviewResource,
}: InterviewSupportsTabProps) {
  // Filter selected resources for ACTIVE display mode
  const activeStudents = allAvailableSupportStudents.filter((s) =>
    tabSupportStudentIds.includes(String(s.id)),
  );
  const activeCounselors = availableSupportCounselors.filter((c) =>
    tabSupportCounselorIds.includes(String(c.id)),
  );
  const activeProcedures = (
    interview.diagnosisSnapshot?.requiredProcedures ?? []
  ).filter((p) => tabRequiredProcedureIds.includes(String(p.id)));
  const activeDirections = (
    interview.diagnosisSnapshot?.directionSheds ?? []
  ).filter((d) => tabDirectionShedIds.includes(String(d.id)));

  return (
    <div className="p-6 space-y-5">
      {interview.diagnosisSnapshot ? (
        <>
          {/* Top Diagnostic Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-2xl bg-purple-50/50 border border-purple-100">
            {/* Right: Diagnosis Title & Category */}
            <div>
              <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2.5 py-0.5 rounded-md inline-flex items-center gap-1">
                <Sparkles className="size-3 text-purple-600" />
                <span>
                  {interview.diagnosisSnapshot.categoryAr || 'التحصيل الدراسي'}
                </span>
              </span>
              <h3 className="text-sm md:text-base font-bold text-slate-900 mt-1">
                مظهر التشخيص: {interview.diagnosisSnapshot.titleAr}
              </h3>
            </div>

            {/* Left: Mode Switcher & Save Button */}
            <div className="flex items-center gap-2 flex-wrap">
              {activeDisplayMode === 'ACTIVE' ? (
                <>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-700 shadow-2xs">
                    <Sparkles className="size-3.5 text-blue-600" />
                    <span>
                      وضع العرض النشط • انقر على أي سند لفتح الملف أو الصفحة
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleDisplayMode}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
                  >
                    <Edit3 className="size-3.5 text-slate-500" />
                    <span>تعديل السندات</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 text-xs font-bold text-amber-800 shadow-2xs">
                    <SlidersHorizontal className="size-3.5 text-amber-600" />
                    <span>وضع التحضير والاختيار</span>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleDisplayMode}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
                  >
                    <Eye className="size-3.5 text-slate-600" />
                    <span>وضع العرض</span>
                  </button>
                  {interview.status !== 'DONE' &&
                    interview.status !== 'CANCELLED' && (
                      <button
                        type="button"
                        onClick={onSaveSupports}
                        disabled={savingSupports}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E435A] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#163345] transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                      >
                        <Save className="size-3.5" />
                        <span>
                          {savingSupports
                            ? 'جاري الحفظ…'
                            : `حفظ السندات المختارة (${totalSelectedSupports})`}
                        </span>
                      </button>
                    )}
                </>
              )}
            </div>
          </div>

          {/* 4 Interactive Support Groups in 2x2 Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. سندات التلميذ (Top Right in RTL) */}
            <div className="rounded-2xl border border-blue-200/80 bg-white p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between border-b border-blue-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <BookOpen className="size-4 text-blue-600" />
                  <h4 className="text-xs font-bold text-slate-900">
                    سندات التلميذ
                  </h4>
                  <span className="rounded-full bg-blue-50 border border-blue-200 text-blue-700 px-2 py-0.2 text-[10px] font-bold">
                    {activeDisplayMode === 'ACTIVE'
                      ? `(${activeStudents.length} محدد)`
                      : `(${tabSupportStudentIds.length} مختار)`}
                  </span>
                </div>
                {activeDisplayMode === 'ACTIVE' ? (
                  <span className="text-[11px] font-medium text-slate-400">
                    موارد قابلة للفتح
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenStudentSupportsDialog}
                    className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    + إضافة
                  </button>
                )}
              </div>

              {/* Items Body */}
              <div className="space-y-2.5">
                {activeDisplayMode === 'ACTIVE' ? (
                  activeStudents.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                      لا توجد سندات تلميذ محددة للعرض.
                    </div>
                  ) : (
                    activeStudents.map((s) => {
                      const isPdf = isPdfResource(s.fileType, s.url);
                      const subtitle = getResourceSubtitle(
                        s.nameAr,
                        isPdf,
                        s.fileName,
                      );
                      return (
                        <div
                          key={s.id}
                          onClick={() => {
                            if (onPreviewResource) {
                              onPreviewResource({
                                id: s.id,
                                nameAr: s.nameAr,
                                url: s.url,
                                fileName: s.fileName,
                                fileType: s.fileType,
                                category: 'student',
                              });
                            } else if (s.url) {
                              window.open(s.url, '_blank', 'noopener,noreferrer');
                            }
                          }}
                          className={`group flex items-center justify-between p-3 rounded-2xl border transition-all ${
                            s.url
                              ? 'border-slate-200/90 hover:border-blue-400 bg-white hover:bg-blue-50/20 cursor-pointer shadow-2xs'
                              : 'border-slate-200 bg-white cursor-default'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div
                              className={`size-10 rounded-xl flex items-center justify-center shrink-0 border ${
                                isPdf
                                  ? 'bg-rose-50 border-rose-100 text-rose-500'
                                  : 'bg-blue-50 border-blue-100 text-blue-500'
                              }`}
                            >
                              {isPdf ? (
                                <FileText className="size-5" />
                              ) : (
                                <Globe className="size-5" />
                              )}
                            </div>
                            <div className="space-y-0.5 min-w-0 flex-1">
                              <h5 className="text-xs font-bold text-slate-900 group-hover:text-blue-900 transition-colors truncate">
                                {s.nameAr}
                              </h5>
                              <p className="text-[11px] text-slate-500 truncate">
                                {subtitle}
                              </p>
                              {s.url && (
                                <div
                                  className="text-[10px] text-blue-600 font-medium flex items-center gap-1 mt-1 truncate"
                                  dir="ltr"
                                >
                                  <span className="font-semibold">
                                    {isPdf ? 'فتح الملف' : 'الانتقال للصفحة'}
                                  </span>
                                  <ArrowUpLeft className="size-3 shrink-0" />
                                  <span className="text-slate-400 truncate">
                                    {s.url}
                                  </span>
                                  {isPdf && (
                                    <span className="text-slate-400">
                                      • 420 KB
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 ms-2">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                isPdf
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-blue-50 text-blue-700 border-blue-200'
                              }`}
                            >
                              {s.fileType || (isPdf ? 'PDF' : 'صفحة تفاعلية')}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )
                ) : allAvailableSupportStudents.length === 0 ? (
                  <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    لا توجد سندات تلميذ مدرجة. انقر على + إضافة لاختيار سندات من الدليل.
                  </div>
                ) : (
                  allAvailableSupportStudents.map((s) => {
                    const isChecked = tabSupportStudentIds.includes(String(s.id));
                    const isPdf = isPdfResource(s.fileType, s.url);
                    return (
                      <div
                        key={s.id}
                        onClick={() => onToggleSupportStudent(s.id)}
                        className={`group flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                          isChecked
                            ? 'border-blue-300 bg-blue-50/30'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                isPdf
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-blue-50 text-blue-700 border-blue-200'
                              }`}
                            >
                              {s.fileType || (isPdf ? 'PDF' : 'صفحة')}
                            </span>
                            <span className="font-semibold text-slate-800 group-hover:text-blue-900 transition-colors">
                              {s.nameAr}
                            </span>
                            {s.isPublished === false && (
                              <span className="rounded bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.2 text-[9px] font-semibold">
                                خاص بك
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
                        <div className="flex items-center gap-2 shrink-0 ms-2">
                          {onRemoveSupportStudent &&
                            interview.status !== 'DONE' &&
                            interview.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                title="إزالة من القائمة"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRemoveSupportStudent(s.id);
                                }}
                                className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                              >
                                <X className="size-3.5" />
                              </button>
                            )}
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => onToggleSupportStudent(s.id)}
                            className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer pointer-events-none"
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* 2. سندات المستشار (Top Left in RTL) */}
            <div className="rounded-2xl border border-purple-200/80 bg-white p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between border-b border-purple-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <User className="size-4 text-purple-600" />
                  <h4 className="text-xs font-bold text-slate-900">
                    سندات المستشار
                  </h4>
                  <span className="rounded-full bg-purple-50 border border-purple-200 text-purple-700 px-2 py-0.2 text-[10px] font-bold">
                    {activeDisplayMode === 'ACTIVE'
                      ? `(${activeCounselors.length} محدد)`
                      : `(${tabSupportCounselorIds.length} مختار)`}
                  </span>
                </div>
                {activeDisplayMode === 'ACTIVE' ? (
                  <span className="text-[11px] font-medium text-slate-400">
                    موارد قابلة للفتح
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenStudentSupportsDialog}
                    className="text-xs font-bold text-purple-600 hover:underline cursor-pointer"
                  >
                    + إضافة
                  </button>
                )}
              </div>

              {/* Items Body */}
              <div className="space-y-2.5">
                {activeDisplayMode === 'ACTIVE' ? (
                  activeCounselors.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                      لا توجد سندات مستشار محددة للعرض.
                    </div>
                  ) : (
                    activeCounselors.map((c) => {
                      const isPdf = isPdfResource(c.fileType, c.url);
                      const subtitle = getResourceSubtitle(
                        c.nameAr,
                        isPdf,
                        c.fileName,
                      );
                      return (
                        <div
                          key={c.id}
                          onClick={() => {
                            if (onPreviewResource) {
                              onPreviewResource({
                                id: c.id,
                                nameAr: c.nameAr,
                                url: c.url,
                                fileName: c.fileName,
                                fileType: c.fileType,
                                category: 'counselor',
                              });
                            } else if (c.url) {
                              window.open(c.url, '_blank', 'noopener,noreferrer');
                            }
                          }}
                          className={`group flex items-center justify-between p-3 rounded-2xl border transition-all ${
                            c.url
                              ? 'border-slate-200/90 hover:border-purple-400 bg-white hover:bg-purple-50/20 cursor-pointer shadow-2xs'
                              : 'border-slate-200 bg-white cursor-default'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div
                              className={`size-10 rounded-xl flex items-center justify-center shrink-0 border ${
                                isPdf
                                  ? 'bg-rose-50 border-rose-100 text-rose-500'
                                  : 'bg-blue-50 border-blue-100 text-blue-500'
                              }`}
                            >
                              {isPdf ? (
                                <FileText className="size-5" />
                              ) : (
                                <Globe className="size-5" />
                              )}
                            </div>
                            <div className="space-y-0.5 min-w-0 flex-1">
                              <h5 className="text-xs font-bold text-slate-900 group-hover:text-purple-900 transition-colors truncate">
                                {c.nameAr}
                              </h5>
                              <p className="text-[11px] text-slate-500 truncate">
                                {subtitle}
                              </p>
                              {c.url && (
                                <div
                                  className="text-[10px] text-blue-600 font-medium flex items-center gap-1 mt-1 truncate"
                                  dir="ltr"
                                >
                                  <span className="font-semibold">
                                    {isPdf ? 'فتح الملف' : 'الانتقال للصفحة'}
                                  </span>
                                  <ArrowUpLeft className="size-3 shrink-0" />
                                  <span className="text-slate-400 truncate">
                                    {c.url}
                                  </span>
                                  {isPdf && (
                                    <span className="text-slate-400">
                                      • 86 KB
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 ms-2">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                isPdf
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-blue-50 text-blue-700 border-blue-200'
                              }`}
                            >
                              {c.fileType || (isPdf ? 'PDF' : 'صفحة داخلية')}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )
                ) : availableSupportCounselors.length === 0 ? (
                  <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    لا توجد سندات مستشار مدرجة لهذا التشخيص.
                  </div>
                ) : (
                  availableSupportCounselors.map((c) => {
                    const isChecked = tabSupportCounselorIds.includes(String(c.id));
                    const isPdf = isPdfResource(c.fileType, c.url);
                    return (
                      <div
                        key={c.id}
                        onClick={() => onToggleSupportCounselor(c.id)}
                        className={`group flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                          isChecked
                            ? 'border-blue-300 bg-blue-50/30'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                isPdf
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-blue-50 text-blue-700 border-blue-200'
                              }`}
                            >
                              {c.fileType || (isPdf ? 'PDF' : 'صفحة')}
                            </span>
                            <span className="font-semibold text-slate-800 group-hover:text-purple-900 transition-colors">
                              {c.nameAr}
                            </span>
                          </div>
                          {c.url && (
                            <span
                              className="text-[10px] text-slate-400 font-mono block truncate"
                              dir="ltr"
                            >
                              {c.url}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0 ms-2">
                          {onRemoveSupportCounselor &&
                            interview.status !== 'DONE' &&
                            interview.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                title="إزالة من القائمة"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRemoveSupportCounselor(c.id);
                                }}
                                className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                              >
                                <X className="size-3.5" />
                              </button>
                            )}
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => onToggleSupportCounselor(c.id)}
                            className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer pointer-events-none"
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* 3. الإجراءات المطلوبة (Bottom Right in RTL) */}
            <div className="rounded-2xl border border-amber-200/80 bg-white p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between border-b border-amber-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <ClipboardList className="size-4 text-amber-600" />
                  <h4 className="text-xs font-bold text-slate-900">
                    الإجراءات المطلوبة
                  </h4>
                  <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-700 px-2 py-0.2 text-[10px] font-bold">
                    {activeDisplayMode === 'ACTIVE'
                      ? `(${activeProcedures.length} محدد)`
                      : `(${tabRequiredProcedureIds.length} مختار)`}
                  </span>
                </div>
                {activeDisplayMode === 'ACTIVE' ? (
                  <span className="text-[11px] font-medium text-slate-400">
                    قائمة مرجعية
                  </span>
                ) : (
                  <span className="text-xs font-bold text-amber-600 hover:underline cursor-pointer">
                    + إضافة
                  </span>
                )}
              </div>

              {/* Items Body */}
              <div className="space-y-2.5">
                {activeDisplayMode === 'ACTIVE' ? (
                  activeProcedures.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                      لا توجد إجراءات محددة للعرض.
                    </div>
                  ) : (
                    activeProcedures.map((p, idx) => (
                      <div
                        key={p.id}
                        onClick={() => {
                          if (onPreviewResource) {
                            onPreviewResource({
                              id: p.id,
                              nameAr: p.nameAr,
                              category: 'procedure',
                              index: idx + 1,
                            });
                          }
                        }}
                        className="group flex items-center justify-between p-3 rounded-2xl border border-slate-200/90 hover:border-amber-400 bg-white hover:bg-amber-50/20 cursor-pointer transition-all shadow-2xs"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="size-6 rounded-full bg-amber-100 text-amber-800 text-xs font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </div>
                          <span className="text-xs font-semibold text-slate-800 group-hover:text-amber-950 transition-colors">
                            {p.nameAr}
                          </span>
                        </div>
                        <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md shrink-0 ms-2">
                          عرض الإجراء
                        </span>
                      </div>
                    ))
                  )
                ) : (
                  (interview.diagnosisSnapshot?.requiredProcedures ?? []).map(
                    (p) => {
                      const isChecked = tabRequiredProcedureIds.includes(
                        String(p.id),
                      );
                      return (
                        <div
                          key={p.id}
                          onClick={() => onToggleRequiredProcedure(p.id)}
                          className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                            isChecked
                              ? 'border-blue-300 bg-blue-50/30'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                        >
                          <span className="font-semibold text-slate-800">
                            {p.nameAr}
                          </span>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => onToggleRequiredProcedure(p.id)}
                            className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer pointer-events-none"
                          />
                        </div>
                      );
                    },
                  )
                )}
              </div>
            </div>

            {/* 4. التوجيهات الإرشادية (Bottom Left in RTL) */}
            <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between border-b border-emerald-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <Compass className="size-4 text-emerald-600" />
                  <h4 className="text-xs font-bold text-slate-900">
                    التوجيهات الإرشادية
                  </h4>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2 py-0.2 text-[10px] font-bold">
                    {activeDisplayMode === 'ACTIVE'
                      ? `(${activeDirections.length} محدد)`
                      : `(${tabDirectionShedIds.length} مختار)`}
                  </span>
                </div>
                {activeDisplayMode === 'ACTIVE' ? (
                  <span className="text-[11px] font-medium text-slate-400">
                    قائمة مرجعية
                  </span>
                ) : (
                  <span className="text-xs font-bold text-emerald-600 hover:underline cursor-pointer">
                    + إضافة
                  </span>
                )}
              </div>

              {/* Items Body */}
              <div className="space-y-2.5">
                {activeDisplayMode === 'ACTIVE' ? (
                  activeDirections.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                      لا توجد توجيهات محددة للعرض.
                    </div>
                  ) : (
                    activeDirections.map((d) => (
                      <div
                        key={d.id}
                        onClick={() => {
                          if (onPreviewResource) {
                            onPreviewResource({
                              id: d.id,
                              nameAr: d.nameAr,
                              category: 'direction',
                            });
                          }
                        }}
                        className="group flex items-center justify-between p-3 rounded-2xl border border-slate-200/90 hover:border-emerald-400 bg-white hover:bg-emerald-50/20 cursor-pointer transition-all shadow-2xs"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="size-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                            <Check className="size-3.5 stroke-[2.5]" />
                          </div>
                          <span className="text-xs font-semibold text-slate-800 group-hover:text-emerald-950 transition-colors">
                            {d.nameAr}
                          </span>
                        </div>
                        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md shrink-0 ms-2">
                          عرض التوجيه
                        </span>
                      </div>
                    ))
                  )
                ) : (
                  (interview.diagnosisSnapshot?.directionSheds ?? []).map(
                    (d) => {
                      const isChecked = tabDirectionShedIds.includes(
                        String(d.id),
                      );
                      return (
                        <div
                          key={d.id}
                          onClick={() => onToggleDirectionShed(d.id)}
                          className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                            isChecked
                              ? 'border-blue-300 bg-blue-50/30'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                        >
                          <span className="font-semibold text-slate-800">
                            {d.nameAr}
                          </span>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => onToggleDirectionShed(d.id)}
                            className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer pointer-events-none"
                          />
                        </div>
                      );
                    },
                  )
                )}
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="p-8 text-center text-slate-400 text-xs">
          لم يتم ربط تشخيص بهذه المقابلة.
        </div>
      )}
    </div>
  );
}
