'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  User,
  Compass,
  ArrowUpLeft,
  X,
  Save,
  SlidersHorizontal,
  Eye,
  Edit3,
  Sparkles,
  FileText,
  Globe,
  ClipboardList,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  InterviewView,
  SupportStudentDto,
  SupportCounselorDto,
  RequiredProcedureDto,
  DirectionShedDto,
  DiagnosisView,
} from '@oriachad/shared';
import type { PreviewResourceItem } from './ResourcePreviewModal';

interface InterviewSupportsTabProps {
  interview: InterviewView;
  allAvailableSupportStudents: SupportStudentDto[];
  availableSupportCounselors: SupportCounselorDto[];
  availableRequiredProcedures?: RequiredProcedureDto[];
  availableDirectionSheds?: DirectionShedDto[];
  tabSupportStudentIds: string[];
  tabSupportCounselorIds: string[];
  tabRequiredProcedureIds: string[];
  tabDirectionShedIds: string[];
  onToggleSupportStudent: (id: number) => void;
  onToggleSupportCounselor: (id: number) => void;
  onToggleRequiredProcedure: (id: number) => void;
  onToggleDirectionShed: (id: number) => void;
  onOpenStudentSupportsDialog: () => void;
  onOpenCounselorSupportsDialog?: () => void;
  onOpenProcedureSupportsDialog?: () => void;
  onOpenDirectionSupportsDialog?: () => void;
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
  diagnosesCatalog?: DiagnosisView[];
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

interface ManifestationGroupItem {
  id: number;
  titleAr: string;
  categoryAr: string;
  supportStudents: SupportStudentDto[];
  supportCounselors: SupportCounselorDto[];
  requiredProcedures: RequiredProcedureDto[];
  directionSheds: DirectionShedDto[];
}

export function InterviewSupportsTab({
  interview,
  allAvailableSupportStudents,
  availableSupportCounselors,
  availableRequiredProcedures,
  availableDirectionSheds,
  tabSupportStudentIds,
  tabSupportCounselorIds,
  tabRequiredProcedureIds,
  tabDirectionShedIds,
  onToggleSupportStudent,
  onToggleSupportCounselor,
  onToggleRequiredProcedure,
  onToggleDirectionShed,
  onOpenStudentSupportsDialog,
  onOpenCounselorSupportsDialog,
  onOpenProcedureSupportsDialog,
  onOpenDirectionSupportsDialog,
  onRemoveSupportStudent,
  onRemoveSupportCounselor,
  onRemoveRequiredProcedure,
  onRemoveDirectionShed,
  activeDisplayMode,
  onToggleDisplayMode,
  onSaveSupports,
  savingSupports,
  totalSelectedSupports,
  onPreviewResource,
  diagnosesCatalog,
}: InterviewSupportsTabProps) {
  // Map of collapsed state for each manifestation (defaults to true: collapsed)
  const [collapsedMap, setCollapsedMap] = useState<Record<number | string, boolean>>({});

  // Compute structured list of manifestations with their admin-configured resources
  const manifestationList = useMemo<ManifestationGroupItem[]>(() => {
    if (interview.diagnosisSnapshot?.items && interview.diagnosisSnapshot.items.length > 0) {
      return interview.diagnosisSnapshot.items.map((item) => {
        const fromCatalog = diagnosesCatalog?.find((d) => d.id === item.id);
        const students =
          item.supportStudents && item.supportStudents.length > 0
            ? item.supportStudents
            : fromCatalog?.supportStudents && fromCatalog.supportStudents.length > 0
              ? fromCatalog.supportStudents
              : interview.diagnosisSnapshot?.items?.length === 1
                ? allAvailableSupportStudents
                : [];

        const counselors =
          item.supportCounselors && item.supportCounselors.length > 0
            ? item.supportCounselors
            : fromCatalog?.supportCounselors && fromCatalog.supportCounselors.length > 0
              ? fromCatalog.supportCounselors
              : interview.diagnosisSnapshot?.items?.length === 1
                ? availableSupportCounselors
                : [];

        const procedures =
          item.requiredProcedures && item.requiredProcedures.length > 0
            ? item.requiredProcedures
            : fromCatalog?.requiredProcedures && fromCatalog.requiredProcedures.length > 0
              ? fromCatalog.requiredProcedures
              : interview.diagnosisSnapshot?.items?.length === 1
                ? (availableRequiredProcedures ?? interview.diagnosisSnapshot?.requiredProcedures ?? [])
                : [];

        const directions =
          item.directionSheds && item.directionSheds.length > 0
            ? item.directionSheds
            : fromCatalog?.directionSheds && fromCatalog.directionSheds.length > 0
              ? fromCatalog.directionSheds
              : interview.diagnosisSnapshot?.items?.length === 1
                ? (availableDirectionSheds ?? interview.diagnosisSnapshot?.directionSheds ?? [])
                : [];

        return {
          id: item.id,
          titleAr: item.titleAr,
          categoryAr: item.categoryAr || interview.diagnosisSnapshot?.categoryAr || 'التحصيل الدراسي',
          supportStudents: students,
          supportCounselors: counselors,
          requiredProcedures: procedures,
          directionSheds: directions,
        };
      });
    }

    if (interview.diagnosisSnapshot) {
      return [
        {
          id: interview.diagnosisSnapshot.id,
          titleAr: interview.diagnosisSnapshot.titleAr,
          categoryAr: interview.diagnosisSnapshot.categoryAr,
          supportStudents: allAvailableSupportStudents,
          supportCounselors: availableSupportCounselors,
          requiredProcedures: availableRequiredProcedures ?? interview.diagnosisSnapshot.requiredProcedures ?? [],
          directionSheds: availableDirectionSheds ?? interview.diagnosisSnapshot.directionSheds ?? [],
        },
      ];
    }

    return [];
  }, [
    interview.diagnosisSnapshot,
    diagnosesCatalog,
    allAvailableSupportStudents,
    availableSupportCounselors,
    availableRequiredProcedures,
    availableDirectionSheds,
  ]);

  // Check if a manifestation is collapsed (default: TRUE in active view, expanded in edit/prep view)
  const isManifestationCollapsed = (id: number | string) => {
    if (collapsedMap[id] !== undefined) {
      return collapsedMap[id];
    }
    return activeDisplayMode === 'ACTIVE';
  };

  const toggleManifestation = (id: number | string) => {
    setCollapsedMap((prev) => ({
      ...prev,
      [id]: !isManifestationCollapsed(id),
    }));
  };

  const collapseAll = () => {
    const next: Record<number | string, boolean> = {};
    manifestationList.forEach((m) => {
      next[m.id] = true;
    });
    setCollapsedMap(next);
  };

  const expandAll = () => {
    const next: Record<number | string, boolean> = {};
    manifestationList.forEach((m) => {
      next[m.id] = false;
    });
    setCollapsedMap(next);
  };

  // Identify any extra resources in the interview not listed under any manifestation
  const assignedStudentIds = new Set(manifestationList.flatMap((m) => m.supportStudents.map((s) => s.id)));
  const assignedCounselorIds = new Set(manifestationList.flatMap((m) => m.supportCounselors.map((c) => c.id)));
  const assignedProcedureIds = new Set(manifestationList.flatMap((m) => m.requiredProcedures.map((p) => p.id)));
  const assignedDirectionIds = new Set(manifestationList.flatMap((m) => m.directionSheds.map((d) => d.id)));

  const extraStudents = allAvailableSupportStudents.filter((s) => !assignedStudentIds.has(s.id));
  const extraCounselors = availableSupportCounselors.filter((c) => !assignedCounselorIds.has(c.id));
  const extraProcedures = (availableRequiredProcedures ?? interview.diagnosisSnapshot?.requiredProcedures ?? []).filter(
    (p) => !assignedProcedureIds.has(p.id),
  );
  const extraDirections = (availableDirectionSheds ?? interview.diagnosisSnapshot?.directionSheds ?? []).filter(
    (d) => !assignedDirectionIds.has(d.id),
  );
  const hasExtraResources =
    extraStudents.length > 0 ||
    extraCounselors.length > 0 ||
    extraProcedures.length > 0 ||
    extraDirections.length > 0;

  // Render the 4 categories for a manifestation
  const renderResourceCategories = (
    students: SupportStudentDto[],
    counselors: SupportCounselorDto[],
    procedures: RequiredProcedureDto[],
    directions: DirectionShedDto[],
  ) => {
    const isStudentChecked = (id: number) =>
      tabSupportStudentIds.length > 0 ? tabSupportStudentIds.includes(String(id)) : true;
    const isCounselorChecked = (id: number) =>
      tabSupportCounselorIds.length > 0 ? tabSupportCounselorIds.includes(String(id)) : true;
    const isProcedureChecked = (id: number) =>
      tabRequiredProcedureIds.length > 0 ? tabRequiredProcedureIds.includes(String(id)) : true;
    const isDirectionChecked = (id: number) =>
      tabDirectionShedIds.length > 0 ? tabDirectionShedIds.includes(String(id)) : true;

    const activeGroupStudents = students.filter((s) => isStudentChecked(s.id));
    const activeGroupCounselors = counselors.filter((c) => isCounselorChecked(c.id));
    const activeGroupProcedures = procedures.filter((p) => isProcedureChecked(p.id));
    const activeGroupDirections = directions.filter((d) => isDirectionChecked(d.id));

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50/50 rounded-b-2xl border-t border-slate-100">
        {/* 1. سندات التلميذ */}
        <div className="rounded-2xl border border-blue-200/80 bg-white p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-blue-100 pb-2.5">
            <div className="flex items-center gap-2">
              <BookOpen className="size-4 text-blue-600" />
              <h4 className="text-xs font-bold text-slate-900">سندات التلميذ</h4>
              <span className="rounded-full bg-blue-50 border border-blue-200 text-blue-700 px-2 py-0.5 text-[10px] font-bold">
                {activeDisplayMode === 'ACTIVE'
                  ? `(${activeGroupStudents.length} محدد)`
                  : `(${students.length} متاح)`}
              </span>
            </div>
            {activeDisplayMode === 'ACTIVE' ? (
              <span className="text-[11px] font-medium text-slate-400">موارد قابلة للفتح</span>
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

          <div className="space-y-2.5">
            {activeDisplayMode === 'ACTIVE' ? (
              activeGroupStudents.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                  لا توجد سندات تلميذ محددة للعرض في هذا المظهر.
                </div>
              ) : (
                activeGroupStudents.map((s) => {
                  const isPdf = isPdfResource(s.fileType, s.url);
                  const subtitle = getResourceSubtitle(s.nameAr, isPdf, s.fileName);
                  return (
                    <button
                      type="button"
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
                            description: s.description,
                            sec1Title: s.sec1Title,
                            sec1Desc: s.sec1Desc,
                            sec2Title: s.sec2Title,
                            sec2Desc: s.sec2Desc,
                            notice: s.notice,
                          });
                        } else if (s.url) {
                          window.open(s.url, '_blank', 'noopener,noreferrer');
                        }
                      }}
                      className={`w-full text-start group flex items-center justify-between p-3 rounded-2xl border transition-colors ${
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
                          {isPdf ? <FileText className="size-5" /> : <Globe className="size-5" />}
                        </div>
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <h5 className="text-xs font-bold text-slate-900 group-hover:text-blue-900 transition-colors truncate">
                            {s.nameAr}
                          </h5>
                          <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>
                          {s.url && (
                            <div
                              className="text-[10px] text-blue-600 font-medium flex items-center gap-1 mt-1 truncate"
                              dir="ltr"
                            >
                              <span className="font-semibold">{isPdf ? 'فتح الملف' : 'الانتقال للصفحة'}</span>
                              <ArrowUpLeft className="size-3 shrink-0" />
                              <span className="text-slate-400 truncate">{s.url}</span>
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
                    </button>
                  );
                })
              )
            ) : students.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                لا توجد سندات تلميذ مدرجة افتراضياً لهذا المظهر.
              </div>
            ) : (
              students.map((s) => {
                const isChecked = isStudentChecked(s.id);
                const isPdf = isPdfResource(s.fileType, s.url);
                return (
                  <label
                    key={s.id}
                    className={`group flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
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
                      </div>
                      {s.url && (
                        <span className="text-[10px] text-slate-400 font-mono block truncate" dir="ltr">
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
                              e.preventDefault();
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
                        className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>

        {/* 2. سندات المستشار */}
        <div className="rounded-2xl border border-purple-200/80 bg-white p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-purple-100 pb-2.5">
            <div className="flex items-center gap-2">
              <User className="size-4 text-purple-600" />
              <h4 className="text-xs font-bold text-slate-900">سندات المستشار</h4>
              <span className="rounded-full bg-purple-50 border border-purple-200 text-purple-700 px-2 py-0.5 text-[10px] font-bold">
                {activeDisplayMode === 'ACTIVE'
                  ? `(${activeGroupCounselors.length} محدد)`
                  : `(${counselors.length} متاح)`}
              </span>
            </div>
            {activeDisplayMode === 'ACTIVE' ? (
              <span className="text-[11px] font-medium text-slate-400">موارد قابلة للفتح</span>
            ) : (
              <button
                type="button"
                onClick={onOpenCounselorSupportsDialog || onOpenStudentSupportsDialog}
                className="text-xs font-bold text-purple-600 hover:underline cursor-pointer"
              >
                + إضافة
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {activeDisplayMode === 'ACTIVE' ? (
              activeGroupCounselors.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                  لا توجد سندات مستشار محددة للعرض في هذا المظهر.
                </div>
              ) : (
                activeGroupCounselors.map((c) => {
                  const isPdf = isPdfResource(c.fileType, c.url);
                  const subtitle = getResourceSubtitle(c.nameAr, isPdf, c.fileName);
                  return (
                    <button
                      type="button"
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
                            description: c.description,
                            sec1Title: c.sec1Title,
                            sec1Desc: c.sec1Desc,
                            sec2Title: c.sec2Title,
                            sec2Desc: c.sec2Desc,
                            notice: c.notice,
                          });
                        } else if (c.url) {
                          window.open(c.url, '_blank', 'noopener,noreferrer');
                        }
                      }}
                      className={`w-full text-start group flex items-center justify-between p-3 rounded-2xl border transition-colors ${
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
                              : 'bg-purple-50 border-purple-100 text-purple-500'
                          }`}
                        >
                          {isPdf ? <FileText className="size-5" /> : <Globe className="size-5" />}
                        </div>
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <h5 className="text-xs font-bold text-slate-900 group-hover:text-purple-900 transition-colors truncate">
                            {c.nameAr}
                          </h5>
                          <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>
                          {c.url && (
                            <div
                              className="text-[10px] text-purple-600 font-medium flex items-center gap-1 mt-1 truncate"
                              dir="ltr"
                            >
                              <span className="font-semibold">{isPdf ? 'فتح الملف' : 'الانتقال للصفحة'}</span>
                              <ArrowUpLeft className="size-3 shrink-0" />
                              <span className="text-slate-400 truncate">{c.url}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 ms-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            isPdf
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-purple-50 text-purple-700 border-purple-200'
                          }`}
                        >
                          {c.fileType || (isPdf ? 'PDF' : 'صفحة')}
                        </span>
                      </div>
                    </button>
                  );
                })
              )
            ) : counselors.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                لا توجد سندات مستشار مدرجة افتراضياً لهذا المظهر.
              </div>
            ) : (
              counselors.map((c) => {
                const isChecked = isCounselorChecked(c.id);
                const isPdf = isPdfResource(c.fileType, c.url);
                return (
                  <label
                    key={c.id}
                    className={`group flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      isChecked
                        ? 'border-purple-300 bg-purple-50/30'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                            isPdf
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-purple-50 text-purple-700 border-purple-200'
                          }`}
                        >
                          {c.fileType || (isPdf ? 'PDF' : 'صفحة')}
                        </span>
                        <span className="font-semibold text-slate-800 group-hover:text-purple-900 transition-colors">
                          {c.nameAr}
                        </span>
                      </div>
                      {c.url && (
                        <span className="text-[10px] text-slate-400 font-mono block truncate" dir="ltr">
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
                              e.preventDefault();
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
                        className="size-4 rounded border-slate-300 text-purple-600 focus:ring-purple-500 cursor-pointer"
                      />
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>

        {/* 3. الإجراءات المطلوبة */}
        <div className="rounded-2xl border border-amber-200/80 bg-white p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-amber-100 pb-2.5">
            <div className="flex items-center gap-2">
              <ClipboardList className="size-4 text-amber-600" />
              <h4 className="text-xs font-bold text-slate-900">الإجراءات المطلوبة</h4>
              <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-700 px-2 py-0.5 text-[10px] font-bold">
                {activeDisplayMode === 'ACTIVE'
                  ? `(${activeGroupProcedures.length} محدد)`
                  : `(${procedures.length} متاح)`}
              </span>
            </div>
            {activeDisplayMode === 'ACTIVE' ? (
              <span className="text-[11px] font-medium text-slate-400">قائمة مرجعية</span>
            ) : (
              <button
                type="button"
                onClick={onOpenProcedureSupportsDialog || onOpenStudentSupportsDialog}
                className="text-xs font-bold text-amber-600 hover:underline cursor-pointer"
              >
                + إضافة
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {activeDisplayMode === 'ACTIVE' ? (
              activeGroupProcedures.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                  لا توجد إجراءات محددة للعرض في هذا المظهر.
                </div>
              ) : (
                activeGroupProcedures.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => {
                      if (onPreviewResource) {
                        onPreviewResource({
                          id: p.id,
                          nameAr: p.nameAr,
                          category: 'procedure',
                          badge: p.badge,
                          party: p.party,
                          timing: p.timing,
                          registry: p.registry,
                          steps: p.steps,
                          notice: p.notice,
                        });
                      }
                    }}
                    className="w-full text-start group flex items-center justify-between p-3 rounded-2xl border border-slate-200/90 hover:border-amber-400 bg-white hover:bg-amber-50/20 cursor-pointer transition-colors shadow-2xs"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="size-10 rounded-xl flex items-center justify-center shrink-0 border bg-amber-50 border-amber-100 text-amber-600">
                        <ClipboardList className="size-5" />
                      </div>
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <h5 className="text-xs font-bold text-slate-900 group-hover:text-amber-900 transition-colors truncate">
                          {p.nameAr}
                        </h5>
                        <p className="text-[11px] text-slate-500 truncate">
                          {p.timing ? `التوقيت: ${p.timing}` : 'إجراء إداري وتربوي معتمد'}
                        </p>
                      </div>
                    </div>
                    {p.badge && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 shrink-0 ms-2">
                        {p.badge}
                      </span>
                    )}
                  </button>
                ))
              )
            ) : procedures.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                لا توجد إجراءات مدرجة افتراضياً لهذا المظهر.
              </div>
            ) : (
              procedures.map((p) => {
                const isChecked = isProcedureChecked(p.id);
                return (
                  <label
                    key={p.id}
                    className={`group flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      isChecked
                        ? 'border-amber-300 bg-amber-50/30'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {p.badge && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            {p.badge}
                          </span>
                        )}
                        <span className="font-semibold text-slate-800 group-hover:text-amber-900 transition-colors">
                          {p.nameAr}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ms-2">
                      {onRemoveRequiredProcedure &&
                        interview.status !== 'DONE' &&
                        interview.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            title="إزالة من القائمة"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              onRemoveRequiredProcedure(p.id);
                            }}
                            className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          >
                            <X className="size-3.5" />
                          </button>
                        )}
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleRequiredProcedure(p.id)}
                        className="size-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                      />
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>

        {/* 4. التوجيهات الإرشادية */}
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-emerald-100 pb-2.5">
            <div className="flex items-center gap-2">
              <Compass className="size-4 text-emerald-600" />
              <h4 className="text-xs font-bold text-slate-900">التوجيهات الإرشادية</h4>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2 py-0.5 text-[10px] font-bold">
                {activeDisplayMode === 'ACTIVE'
                  ? `(${activeGroupDirections.length} محدد)`
                  : `(${directions.length} متاح)`}
              </span>
            </div>
            {activeDisplayMode === 'ACTIVE' ? (
              <span className="text-[11px] font-medium text-slate-400">قائمة مرجعية</span>
            ) : (
              <button
                type="button"
                onClick={onOpenDirectionSupportsDialog || onOpenStudentSupportsDialog}
                className="text-xs font-bold text-emerald-600 hover:underline cursor-pointer"
              >
                + إضافة
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {activeDisplayMode === 'ACTIVE' ? (
              activeGroupDirections.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                  لا توجد توجيهات محددة للعرض في هذا المظهر.
                </div>
              ) : (
                activeGroupDirections.map((d) => (
                  <button
                    type="button"
                    key={d.id}
                    onClick={() => {
                      if (onPreviewResource) {
                        onPreviewResource({
                          id: d.id,
                          nameAr: d.nameAr,
                          category: 'direction',
                          badge: d.badge,
                          badgeSub: d.badgeSub,
                          goal: d.goal,
                          method: d.method,
                          tool: d.tool,
                          axesTitle: d.axesTitle,
                          axes: d.axes,
                          tip: d.tip,
                        });
                      }
                    }}
                    className="w-full text-start group flex items-center justify-between p-3 rounded-2xl border border-slate-200/90 hover:border-emerald-400 bg-white hover:bg-emerald-50/20 cursor-pointer transition-colors shadow-2xs"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="size-10 rounded-xl flex items-center justify-center shrink-0 border bg-emerald-50 border-emerald-100 text-emerald-600">
                        <Compass className="size-5" />
                      </div>
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <h5 className="text-xs font-bold text-slate-900 group-hover:text-emerald-900 transition-colors truncate">
                          {d.nameAr}
                        </h5>
                        <p className="text-[11px] text-slate-500 truncate">
                          {d.goal ? `الهدف: ${d.goal}` : 'إرشاد منهجي وتوجيه نفسي وتربوي'}
                        </p>
                      </div>
                    </div>
                    {d.badge && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0 ms-2">
                        {d.badge}
                      </span>
                    )}
                  </button>
                ))
              )
            ) : directions.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                لا توجد توجيهات إرشادية مدرجة افتراضياً لهذا المظهر.
              </div>
            ) : (
              directions.map((d) => {
                const isChecked = isDirectionChecked(d.id);
                return (
                  <label
                    key={d.id}
                    className={`group flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      isChecked
                        ? 'border-emerald-300 bg-emerald-50/30'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {d.badge && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {d.badge}
                          </span>
                        )}
                        <span className="font-semibold text-slate-800 group-hover:text-emerald-900 transition-colors">
                          {d.nameAr}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ms-2">
                      {onRemoveDirectionShed &&
                        interview.status !== 'DONE' &&
                        interview.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            title="إزالة من القائمة"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              onRemoveDirectionShed(d.id);
                            }}
                            className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          >
                            <X className="size-3.5" />
                          </button>
                        )}
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleDirectionShed(d.id)}
                        className="size-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 space-y-5">
      {interview.diagnosisSnapshot ? (
        <>
          {/* Top Diagnostic Banner */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 p-4 rounded-2xl bg-gradient-to-r from-purple-50/70 via-purple-50/40 to-white border border-purple-100 shadow-2xs">
            {/* Right: Diagnosis Title & Category */}
            <div className="space-y-1 flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-slate-500">التشخيص (المجال):</span>
                <span className="text-xs font-bold text-purple-700 bg-purple-100/90 px-2.5 py-0.5 rounded-lg inline-flex items-center gap-1.5 border border-purple-200/70">
                  <Sparkles className="size-3 text-purple-600" />
                  <span>
                    {interview.diagnosisSnapshot.categoryAr || 'التحصيل الدراسي'}
                  </span>
                </span>
              </div>
            </div>

            {/* Left: Mode Switcher, Save & Accordion Controls */}
            <div className="flex items-center gap-2 flex-wrap shrink-0 sm:self-center">
              {manifestationList.length > 1 && (
                <div className="flex items-center gap-1 border border-slate-200 rounded-xl p-0.5 bg-slate-50 text-[11px] font-bold text-slate-600">
                  <button
                    type="button"
                    onClick={collapseAll}
                    className="px-2 py-1 rounded-lg hover:bg-white transition-colors cursor-pointer"
                  >
                    طي الكل
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={expandAll}
                    className="px-2 py-1 rounded-lg hover:bg-white transition-colors cursor-pointer"
                  >
                    توسيع الكل
                  </button>
                </div>
              )}

              {activeDisplayMode === 'ACTIVE' ? (
                <>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-700 shadow-2xs">
                    <Sparkles className="size-3.5 text-blue-600" />
                    <span>وضع العرض النشط • انقر على أي مظهر لفتحه ومطالعة سنداته</span>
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

          {/* List of Manifestation Sections (Collapsible / Collapsed by default) */}
          <div className="space-y-4">
            {manifestationList.map((m, index) => {
              const collapsed = isManifestationCollapsed(m.id);
              const totalManifestationResources =
                m.supportStudents.length +
                m.supportCounselors.length +
                m.requiredProcedures.length +
                m.directionSheds.length;

              const isStudentActive = (id: number) =>
                tabSupportStudentIds.length > 0 ? tabSupportStudentIds.includes(String(id)) : true;
              const isCounselorActive = (id: number) =>
                tabSupportCounselorIds.length > 0 ? tabSupportCounselorIds.includes(String(id)) : true;
              const isProcedureActive = (id: number) =>
                tabRequiredProcedureIds.length > 0 ? tabRequiredProcedureIds.includes(String(id)) : true;
              const isDirectionActive = (id: number) =>
                tabDirectionShedIds.length > 0 ? tabDirectionShedIds.includes(String(id)) : true;

              const activeInThisGroup =
                m.supportStudents.filter((s) => isStudentActive(s.id)).length +
                m.supportCounselors.filter((c) => isCounselorActive(c.id)).length +
                m.requiredProcedures.filter((p) => isProcedureActive(p.id)).length +
                m.directionSheds.filter((d) => isDirectionActive(d.id)).length;

              return (
                <div
                  key={m.id}
                  className={`rounded-2xl border transition-colors shadow-2xs overflow-hidden ${
                    collapsed
                      ? 'border-slate-200/90 bg-white hover:border-purple-200'
                      : 'border-purple-200 bg-white ring-1 ring-purple-100'
                  }`}
                >
                  {/* Collapsible Header */}
                  <button
                    type="button"
                    onClick={() => toggleManifestation(m.id)}
                    className="w-full text-start flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 cursor-pointer hover:bg-slate-50/70 transition-colors select-none"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-8 rounded-xl bg-purple-100/80 border border-purple-200 flex items-center justify-center shrink-0 text-purple-700 font-bold text-xs">
                        {index + 1}
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-slate-900">{m.titleAr}</h4>
                          <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200/60">
                            {m.categoryAr}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          الموارد المندرجة ضمن هذا المظهر من ضبط لوحة الإدارة
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap shrink-0 self-end sm:self-center">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold">
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                          {m.supportStudents.length} تلميذ
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                          {m.supportCounselors.length} مستشار
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                          {m.requiredProcedures.length} إجراءات
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {m.directionSheds.length} توجيهات
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-extrabold border border-slate-200">
                          {activeDisplayMode === 'ACTIVE'
                            ? `${activeInThisGroup} محدد للعرض`
                            : `إجمالي: ${totalManifestationResources}`}
                        </span>
                      </div>

                      <div className="p-1 rounded-lg text-slate-400 hover:text-purple-700 hover:bg-purple-50 transition-colors">
                        {collapsed ? (
                          <ChevronDown className="size-5" />
                        ) : (
                          <ChevronUp className="size-5 text-purple-700" />
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Body with 4 resource categories when expanded */}
                  {!collapsed &&
                    renderResourceCategories(
                      m.supportStudents,
                      m.supportCounselors,
                      m.requiredProcedures,
                      m.directionSheds,
                    )}
                </div>
              );
            })}

            {/* Extra user-added resources not belonging to any of the selected manifestations */}
            {hasExtraResources && (
              <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleManifestation('extra-resources')}
                  className="w-full text-start flex items-center justify-between p-4 cursor-pointer hover:bg-slate-50/70 transition-colors select-none"
                >
                  <div className="flex items-center gap-3">
                    <div className="size-8 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-slate-700 font-bold text-xs">
                      +
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">سندات ومراجع إضافية مخصصة</h4>
                      <p className="text-xs text-slate-500">
                        سندات إضافية تم اختيارها يدوياً للمقابلة
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold border border-slate-200">
                      {extraStudents.length + extraCounselors.length + extraProcedures.length + extraDirections.length} موارد إضافية
                    </span>
                    {isManifestationCollapsed('extra-resources') ? (
                      <ChevronDown className="size-5 text-slate-400" />
                    ) : (
                      <ChevronUp className="size-5 text-slate-600" />
                    )}
                  </div>
                </button>

                {!isManifestationCollapsed('extra-resources') &&
                  renderResourceCategories(extraStudents, extraCounselors, extraProcedures, extraDirections)}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl bg-white">
          لم يتم تحديد تشخيص أو مظاهر تشخيص لهذه المقابلة بعد.
        </div>
      )}
    </div>
  );
}
