'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  User,
  Compass,
  Save,
  SlidersHorizontal,
  Eye,
  Edit3,
  Sparkles,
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
import { getResourceSubtitle, isPdfResource } from './resource-guidance';
import { SupportCategoryCard, type SupportCategoryTheme } from './SupportCategoryCard';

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
  onOpenStudentSupportsDialog: (manifestationId?: number) => void;
  onOpenCounselorSupportsDialog?: (manifestationId?: number) => void;
  onOpenProcedureSupportsDialog?: (manifestationId?: number) => void;
  onOpenDirectionSupportsDialog?: (manifestationId?: number) => void;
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

interface ManifestationGroupItem {
  id: number;
  titleAr: string;
  categoryAr: string;
  supportStudents: SupportStudentDto[];
  supportCounselors: SupportCounselorDto[];
  requiredProcedures: RequiredProcedureDto[];
  directionSheds: DirectionShedDto[];
}

const THEMES: Record<'student' | 'counselor' | 'procedure' | 'direction', SupportCategoryTheme> = {
  student: {
    border: 'border-blue-200/80',
    headerBorder: 'border-blue-100',
    badgeBg: 'bg-blue-50 border-blue-200 text-blue-700',
    addBtnColor: 'text-blue-600',
    hoverBorder: 'hover:border-blue-400',
    hoverBg: 'hover:bg-blue-50/20',
    hoverText: 'group-hover:text-blue-900',
    iconBg: 'bg-blue-50 border-blue-100 text-blue-500',
    urlText: 'text-blue-600',
    checkedBorder: 'border-blue-300 bg-blue-50/30',
    checkboxColor: 'text-blue-600 focus:ring-blue-500',
    tagBg: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  counselor: {
    border: 'border-purple-200/80',
    headerBorder: 'border-purple-100',
    badgeBg: 'bg-purple-50 border-purple-200 text-purple-700',
    addBtnColor: 'text-purple-600',
    hoverBorder: 'hover:border-purple-400',
    hoverBg: 'hover:bg-purple-50/20',
    hoverText: 'group-hover:text-purple-900',
    iconBg: 'bg-purple-50 border-purple-100 text-purple-500',
    urlText: 'text-purple-600',
    checkedBorder: 'border-purple-300 bg-purple-50/30',
    checkboxColor: 'text-purple-600 focus:ring-purple-500',
    tagBg: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  procedure: {
    border: 'border-amber-200/80',
    headerBorder: 'border-amber-100',
    badgeBg: 'bg-amber-50 border-amber-200 text-amber-700',
    addBtnColor: 'text-amber-600',
    hoverBorder: 'hover:border-amber-400',
    hoverBg: 'hover:bg-amber-50/20',
    hoverText: 'group-hover:text-amber-900',
    iconBg: 'bg-amber-50 border-amber-100 text-amber-600',
    urlText: 'text-amber-600',
    checkedBorder: 'border-amber-300 bg-amber-50/30',
    checkboxColor: 'text-amber-600 focus:ring-amber-500',
    tagBg: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  direction: {
    border: 'border-emerald-200/80',
    headerBorder: 'border-emerald-100',
    badgeBg: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    addBtnColor: 'text-emerald-600',
    hoverBorder: 'hover:border-emerald-400',
    hoverBg: 'hover:bg-emerald-50/20',
    hoverText: 'group-hover:text-emerald-900',
    iconBg: 'bg-emerald-50 border-emerald-100 text-emerald-600',
    urlText: 'text-emerald-600',
    checkedBorder: 'border-emerald-300 bg-emerald-50/30',
    checkboxColor: 'text-emerald-600 focus:ring-emerald-500',
    tagBg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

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
  const [collapsedMap, setCollapsedMap] = useState<Record<number | string, boolean>>({});
  const isReadonly = interview.status === 'DONE' || interview.status === 'CANCELLED';

  const manifestationList = useMemo<ManifestationGroupItem[]>(() => {
    const allowedStudentIds = new Set(allAvailableSupportStudents.map((s) => s.id));
    const allowedCounselorIds = new Set(availableSupportCounselors.map((c) => c.id));
    const allowedProcIds = new Set(
      (availableRequiredProcedures ?? interview.diagnosisSnapshot?.requiredProcedures ?? []).map((p) => p.id),
    );
    const allowedDirIds = new Set(
      (availableDirectionSheds ?? interview.diagnosisSnapshot?.directionSheds ?? []).map((d) => d.id),
    );

    if (interview.diagnosisSnapshot?.items && interview.diagnosisSnapshot.items.length > 0) {
      return interview.diagnosisSnapshot.items.map((item) => {
        const fromCatalog = diagnosesCatalog?.find((d) => d.id === item.id);
        const isSingle = interview.diagnosisSnapshot?.items?.length === 1;
        return {
          id: item.id,
          titleAr: item.titleAr,
          categoryAr: item.categoryAr || interview.diagnosisSnapshot?.categoryAr || 'التحصيل الدراسي',
          supportStudents: (item.supportStudents && item.supportStudents.length > 0
            ? item.supportStudents
            : fromCatalog?.supportStudents && fromCatalog.supportStudents.length > 0
              ? fromCatalog.supportStudents
              : isSingle
                ? allAvailableSupportStudents
                : []
          ).filter((s) => allowedStudentIds.has(s.id)),
          supportCounselors: (item.supportCounselors && item.supportCounselors.length > 0
            ? item.supportCounselors
            : fromCatalog?.supportCounselors && fromCatalog.supportCounselors.length > 0
              ? fromCatalog.supportCounselors
              : isSingle
                ? availableSupportCounselors
                : []
          ).filter((c) => allowedCounselorIds.has(c.id)),
          requiredProcedures: (item.requiredProcedures && item.requiredProcedures.length > 0
            ? item.requiredProcedures
            : fromCatalog?.requiredProcedures && fromCatalog.requiredProcedures.length > 0
              ? fromCatalog.requiredProcedures
              : isSingle
                ? (availableRequiredProcedures ?? interview.diagnosisSnapshot?.requiredProcedures ?? [])
                : []
          ).filter((p) => allowedProcIds.has(p.id)),
          directionSheds: (item.directionSheds && item.directionSheds.length > 0
            ? item.directionSheds
            : fromCatalog?.directionSheds && fromCatalog.directionSheds.length > 0
              ? fromCatalog.directionSheds
              : isSingle
                ? (availableDirectionSheds ?? interview.diagnosisSnapshot?.directionSheds ?? [])
                : []
          ).filter((d) => allowedDirIds.has(d.id)),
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

  const isManifestationCollapsed = (id: number | string) =>
    collapsedMap[id] !== undefined ? collapsedMap[id] : activeDisplayMode === 'ACTIVE';

  const toggleManifestation = (id: number | string) => {
    setCollapsedMap((prev) => ({ ...prev, [id]: !isManifestationCollapsed(id) }));
  };

  const setAllCollapsed = (collapsed: boolean) => {
    const next: Record<number | string, boolean> = {};
    manifestationList.forEach((m) => {
      next[m.id] = collapsed;
    });
    setCollapsedMap(next);
  };

  const renderResourceCategories = (
    students: SupportStudentDto[],
    counselors: SupportCounselorDto[],
    procedures: RequiredProcedureDto[],
    directions: DirectionShedDto[],
    manifestationId?: number,
  ) => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50/50 rounded-b-2xl border-t border-slate-100">
      <SupportCategoryCard
        title="سندات التلميذ"
        icon={<BookOpen className="size-4 text-blue-600" />}
        theme={THEMES.student}
        activeDisplayMode={activeDisplayMode}
        activeHeaderHint="موارد قابلة للفتح"
        emptyActiveText="لا توجد سندات تلميذ محددة للعرض في هذا المظهر."
        emptyPrepText="لا توجد سندات تلميذ مدرجة افتراضياً لهذا المظهر."
        supportsUrl
        isReadonly={isReadonly}
        selectedIds={tabSupportStudentIds}
        onToggle={onToggleSupportStudent}
        onRemove={onRemoveSupportStudent}
        onAdd={() => onOpenStudentSupportsDialog(manifestationId)}
        items={students.map((s) => ({
          id: s.id,
          nameAr: s.nameAr,
          subtitle: getResourceSubtitle(s.nameAr, isPdfResource(s.fileType, s.url), s.fileName, s.description),
          url: s.url,
          fileType: s.fileType,
          badgeText: s.fileType,
        }))}
        onPreview={(id) => {
          const s = students.find((x) => x.id === id);
          if (!s) return;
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
      />

      <SupportCategoryCard
        title="سندات المستشار"
        icon={<User className="size-4 text-purple-600" />}
        theme={THEMES.counselor}
        activeDisplayMode={activeDisplayMode}
        activeHeaderHint="موارد قابلة للفتح"
        emptyActiveText="لا توجد سندات مستشار محددة للعرض في هذا المظهر."
        emptyPrepText="لا توجد سندات مستشار مدرجة افتراضياً لهذا المظهر."
        supportsUrl
        isReadonly={isReadonly}
        selectedIds={tabSupportCounselorIds}
        onToggle={onToggleSupportCounselor}
        onRemove={onRemoveSupportCounselor}
        onAdd={() => (onOpenCounselorSupportsDialog || onOpenStudentSupportsDialog)(manifestationId)}
        items={counselors.map((c) => ({
          id: c.id,
          nameAr: c.nameAr,
          subtitle: getResourceSubtitle(c.nameAr, isPdfResource(c.fileType, c.url), c.fileName, c.description),
          url: c.url,
          fileType: c.fileType,
          badgeText: c.fileType,
        }))}
        onPreview={(id) => {
          const c = counselors.find((x) => x.id === id);
          if (!c) return;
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
      />

      <SupportCategoryCard
        title="الإجراءات المطلوبة"
        icon={<ClipboardList className="size-4 text-amber-600" />}
        theme={THEMES.procedure}
        activeDisplayMode={activeDisplayMode}
        activeHeaderHint="قائمة مرجعية"
        emptyActiveText="لا توجد إجراءات محددة للعرض في هذا المظهر."
        emptyPrepText="لا توجد إجراءات مدرجة افتراضياً لهذا المظهر."
        isReadonly={isReadonly}
        selectedIds={tabRequiredProcedureIds}
        onToggle={onToggleRequiredProcedure}
        onRemove={onRemoveRequiredProcedure}
        onAdd={() => (onOpenProcedureSupportsDialog || onOpenStudentSupportsDialog)(manifestationId)}
        items={procedures.map((p) => ({
          id: p.id,
          nameAr: p.nameAr,
          subtitle: p.description || (p.timing ? `التوقيت: ${p.timing}` : 'إجراء إداري وتربوي معتمد'),
          badgeText: p.badge,
        }))}
        onPreview={(id) => {
          const p = procedures.find((x) => x.id === id);
          if (!p || !onPreviewResource) return;
          onPreviewResource({
            id: p.id,
            nameAr: p.nameAr,
            category: 'procedure',
            badge: p.badge,
            description: p.description,
            party: p.party,
            timing: p.timing,
            registry: p.registry,
            steps: p.steps,
            notice: p.notice,
          });
        }}
      />

      <SupportCategoryCard
        title="التوجيهات الإرشادية"
        icon={<Compass className="size-4 text-emerald-600" />}
        theme={THEMES.direction}
        activeDisplayMode={activeDisplayMode}
        activeHeaderHint="قائمة مرجعية"
        emptyActiveText="لا توجد توجيهات محددة للعرض في هذا المظهر."
        emptyPrepText="لا توجد توجيهات إرشادية مدرجة افتراضياً لهذا المظهر."
        isReadonly={isReadonly}
        selectedIds={tabDirectionShedIds}
        onToggle={onToggleDirectionShed}
        onRemove={onRemoveDirectionShed}
        onAdd={() => (onOpenDirectionSupportsDialog || onOpenStudentSupportsDialog)(manifestationId)}
        items={directions.map((d) => ({
          id: d.id,
          nameAr: d.nameAr,
          subtitle: d.description || d.badgeSub || (d.goal ? `الهدف: ${d.goal}` : 'إرشاد منهجي وتوجيه نفسي وتربوي'),
          badgeText: d.badge,
        }))}
        onPreview={(id) => {
          const d = directions.find((x) => x.id === id);
          if (!d || !onPreviewResource) return;
          onPreviewResource({
            id: d.id,
            nameAr: d.nameAr,
            category: 'direction',
            badge: d.badge,
            badgeSub: d.badgeSub,
            description: d.description,
            goal: d.goal,
            method: d.method,
            tool: d.tool,
            axesTitle: d.axesTitle,
            axes: d.axes,
            tip: d.tip,
          });
        }}
      />
    </div>
  );

  return (
    <div className="p-6 space-y-5">
      {interview.diagnosisSnapshot ? (
        <>
          <div className="flex flex-wrap items-center justify-end gap-2 p-4 rounded-2xl bg-gradient-to-r from-purple-50/70 via-purple-50/40 to-white border border-purple-100 shadow-2xs">
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {manifestationList.length > 1 && (
                <div className="flex items-center gap-1 border border-slate-200 rounded-xl p-0.5 bg-slate-50 text-[11px] font-bold text-slate-600">
                  <button
                    type="button"
                    onClick={() => setAllCollapsed(true)}
                    className="px-2 py-1 rounded-lg hover:bg-white transition-colors cursor-pointer"
                  >
                    طي الكل
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setAllCollapsed(false)}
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
                  {!isReadonly && (
                    <button
                      type="button"
                      onClick={onSaveSupports}
                      disabled={savingSupports}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E435A] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#163345] transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="size-3.5" />
                      <span>
                        {savingSupports ? 'جاري الحفظ…' : `حفظ السندات المختارة (${totalSelectedSupports})`}
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="space-y-4">
            {manifestationList.map((m, index) => {
              const collapsed = isManifestationCollapsed(m.id);
              const totalManifestationResources =
                m.supportStudents.length +
                m.supportCounselors.length +
                m.requiredProcedures.length +
                m.directionSheds.length;

              const activeInThisGroup =
                m.supportStudents.filter((s) => tabSupportStudentIds.includes(String(s.id))).length +
                m.supportCounselors.filter((c) => tabSupportCounselorIds.includes(String(c.id))).length +
                m.requiredProcedures.filter((p) => tabRequiredProcedureIds.includes(String(p.id))).length +
                m.directionSheds.filter((d) => tabDirectionShedIds.includes(String(d.id))).length;

              return (
                <div
                  key={m.id}
                  className={`rounded-2xl border transition-colors shadow-2xs overflow-hidden ${
                    collapsed
                      ? 'border-slate-200/90 bg-white hover:border-purple-200'
                      : 'border-purple-200 bg-white ring-1 ring-purple-100'
                  }`}
                >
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
                        {collapsed ? <ChevronDown className="size-5" /> : <ChevronUp className="size-5 text-purple-700" />}
                      </div>
                    </div>
                  </button>

                  {!collapsed &&
                    renderResourceCategories(
                      m.supportStudents,
                      m.supportCounselors,
                      m.requiredProcedures,
                      m.directionSheds,
                      m.id,
                    )}
                </div>
              );
            })}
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
