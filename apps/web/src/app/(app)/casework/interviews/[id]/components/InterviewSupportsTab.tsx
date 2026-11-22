'use client';

import {
  BookOpen,
  User,
  Stethoscope,
  Compass,
  ArrowUpLeft,
  X,
  CheckCircle2,
  Save,
  SlidersHorizontal,
  Eye,
} from 'lucide-react';
import type {
  InterviewView,
  SupportStudentDto,
  SupportCounselorDto,
} from '@oriachad/shared';

interface InterviewSupportsTabProps {
  interview: InterviewView;
  allAvailableSupportStudents: SupportStudentDto[];
  availableSupportCounselors: SupportCounselorDto[];
  tabRequiredProcedureIds: string[];
  tabDirectionShedIds: string[];
  onOpenStudentSupportsDialog: () => void;
  onRemoveSupportStudent: (id: number) => void;
  onRemoveSupportCounselor: (id: number) => void;
  onToggleRequiredProcedure: (id: number) => void;
  onRemoveRequiredProcedure: (id: number) => void;
  onToggleDirectionShed: (id: number) => void;
  onRemoveDirectionShed: (id: number) => void;
  activeDisplayMode: 'PREP' | 'ACTIVE';
  onToggleDisplayMode: () => void;
  onSaveSupports: () => void;
  savingSupports: boolean;
  totalSelectedSupports: number;
}

export function InterviewSupportsTab({
  interview,
  allAvailableSupportStudents,
  availableSupportCounselors,
  tabRequiredProcedureIds,
  tabDirectionShedIds,
  onOpenStudentSupportsDialog,
  onRemoveSupportStudent,
  onRemoveSupportCounselor,
  onToggleRequiredProcedure,
  onRemoveRequiredProcedure,
  onToggleDirectionShed,
  onRemoveDirectionShed,
  activeDisplayMode,
  onToggleDisplayMode,
  onSaveSupports,
  savingSupports,
  totalSelectedSupports,
}: InterviewSupportsTabProps) {
  return (
    <div className="p-6 space-y-5">
      {interview.diagnosisSnapshot ? (
        <>
          {/* Top Diagnostic Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-2xl bg-purple-50/50 border border-purple-100">
            <div>
              <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-md">
                {interview.diagnosisSnapshot.categoryAr || 'مظهر التشخيص'}
              </span>
              <h3 className="text-sm font-bold text-slate-900 mt-1">
                مظهر التشخيص: {interview.diagnosisSnapshot.titleAr}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleDisplayMode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
              >
                {activeDisplayMode === 'ACTIVE' ? (
                  <>
                    <Eye className="size-3.5 text-blue-600" />
                    <span>عرض الحالة الفارغة</span>
                  </>
                ) : (
                  <>
                    <SlidersHorizontal className="size-3.5 text-amber-600" />
                    <span>وضع التحضير والاختيار</span>
                  </>
                )}
              </button>

              {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
                <button
                  type="button"
                  onClick={onSaveSupports}
                  disabled={savingSupports}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E435A] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#163345] transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  <Save className="size-3.5" />
                  <span>{savingSupports ? 'جاري الحفظ…' : `حفظ السندات المختارة (${totalSelectedSupports})`}</span>
                </button>
              )}
            </div>
          </div>

          {/* 4 Interactive Support Groups in 2x2 Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. سندات التلميذ */}
            <div className="rounded-2xl border border-blue-200/80 bg-white p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between border-b border-blue-100 pb-2.5">
                <button
                  type="button"
                  onClick={onOpenStudentSupportsDialog}
                  className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity text-start"
                >
                  <BookOpen className="size-4 text-blue-600" />
                  <h4 className="text-xs font-bold text-slate-900">سندات التلميذ</h4>
                  <span className="rounded-full bg-blue-50 border border-blue-200 text-blue-700 px-2 py-0.2 text-[10px] font-bold">
                    {allAvailableSupportStudents.length} سند
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onOpenStudentSupportsDialog}
                  className="text-[11px] font-semibold text-blue-600 cursor-pointer hover:underline"
                >
                  + إضافة
                </button>
              </div>

              {/* List of items */}
              <div className="space-y-2">
                {allAvailableSupportStudents.length === 0 ? (
                  <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    لا توجد سندات تلميذ مدرجة. انقر على + إضافة لاختيار سندات من الدليل.
                  </div>
                ) : (
                  allAvailableSupportStudents.map((s) => {
                    return (
                      <div
                        key={s.id}
                        onClick={() => {
                          if (s.url) {
                            window.open(s.url, '_blank', 'noopener,noreferrer');
                          }
                        }}
                        className={`group flex items-center justify-between p-2.5 rounded-xl border text-xs transition-all ${
                          s.url
                            ? 'border-blue-200 hover:border-blue-400 bg-white hover:bg-blue-50/50 cursor-pointer shadow-2xs'
                            : 'border-slate-200 bg-white cursor-default'
                        }`}
                      >
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="rounded bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.2 text-[9px] font-bold font-mono">
                              {s.fileType || 'PDF'}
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
                            <span className="text-[10px] text-slate-400 group-hover:text-blue-600/70 font-mono block truncate" dir="ltr">
                              {s.url}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {s.url && (
                            <span className="text-[10px] font-semibold text-blue-600 group-hover:text-blue-700 flex items-center gap-0.5">
                              فتح الملف <ArrowUpLeft className="size-3" />
                            </span>
                          )}
                          {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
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
                        </div>
                      </div>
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
                  <span className="rounded-full bg-purple-50 border border-purple-200 text-purple-700 px-2 py-0.2 text-[10px] font-bold">
                    {availableSupportCounselors.length} سند
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {availableSupportCounselors.length === 0 ? (
                  <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    لا توجد سندات مستشار مدرجة لهذا التشخيص.
                  </div>
                ) : (
                  availableSupportCounselors.map((c) => {
                    return (
                      <div
                        key={c.id}
                        onClick={() => {
                          if (c.url) {
                            window.open(c.url, '_blank', 'noopener,noreferrer');
                          }
                        }}
                        className={`group flex items-center justify-between p-2.5 rounded-xl border text-xs transition-all ${
                          c.url
                            ? 'border-purple-200 hover:border-purple-400 bg-white hover:bg-purple-50/50 cursor-pointer shadow-2xs'
                            : 'border-slate-200 bg-white cursor-default'
                        }`}
                      >
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="rounded bg-purple-100 text-purple-800 px-1.5 py-0.2 text-[9px] font-bold">
                              {c.fileType || 'دليل'}
                            </span>
                            <span className="font-semibold text-slate-800 group-hover:text-purple-900 transition-colors">
                              {c.nameAr}
                            </span>
                          </div>
                          {c.url && (
                            <span className="text-[10px] text-slate-400 group-hover:text-purple-600/70 font-mono block truncate" dir="ltr">
                              {c.url}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {c.url && (
                            <span className="text-[10px] font-semibold text-purple-600 group-hover:text-purple-700 flex items-center gap-0.5">
                              الانتقال للصفحة <ArrowUpLeft className="size-3" />
                            </span>
                          )}
                          {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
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
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* 3. الإجراءات المطلوبة */}
            <div className="rounded-2xl border border-amber-200/80 bg-white p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between border-b border-amber-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <Stethoscope className="size-4 text-amber-600" />
                  <h4 className="text-xs font-bold text-slate-900">الإجراءات المطلوبة</h4>
                  <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-700 px-2 py-0.2 text-[10px] font-bold">
                    {tabRequiredProcedureIds.length} مختار
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {(interview.diagnosisSnapshot.requiredProcedures ?? []).filter((p) => !tabRequiredProcedureIds.includes(String(p.id)) && false /* keep all */).length === -1 ? null : (
                  (interview.diagnosisSnapshot.requiredProcedures ?? []).map((p, idx) => {
                    const isChecked = tabRequiredProcedureIds.includes(String(p.id));
                    return (
                      <div
                        key={p.id}
                        onClick={() => onToggleRequiredProcedure(p.id)}
                        className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                          isChecked
                            ? 'border-amber-300 bg-amber-50/40'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="size-5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px] flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="font-semibold text-slate-800">{p.nameAr}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
                            <button
                              type="button"
                              title="إزالة من القائمة"
                              onClick={(e) => {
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
                            readOnly
                            className="rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer pointer-events-none"
                          />
                        </div>
                      </div>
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
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2 py-0.2 text-[10px] font-bold">
                    {tabDirectionShedIds.length} مختار
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {(interview.diagnosisSnapshot.directionSheds ?? []).map((d) => {
                  const isChecked = tabDirectionShedIds.includes(String(d.id));
                  return (
                    <div
                      key={d.id}
                      onClick={() => onToggleDirectionShed(d.id)}
                      className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                        isChecked
                          ? 'border-emerald-300 bg-emerald-50/40'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className={`size-4 ${isChecked ? 'text-emerald-600' : 'text-slate-300'}`} />
                        <span className="font-semibold text-slate-800">{d.nameAr}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            title="إزالة من القائمة"
                            onClick={(e) => {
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
                          readOnly
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer pointer-events-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="p-8 text-center text-slate-400 text-xs">لم يتم ربط تشخيص بهذه المقابلة.</div>
      )}
    </div>
  );
}
