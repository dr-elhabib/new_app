'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Loader2,
  Stethoscope,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  DiagnosisView,
  FollowUpRow,
  GroupRow,
  StudentSearchResult,
} from '@oriachad/shared';
import { formatClassCodeAr } from '@oriachad/shared';
import { SearchSelection, type SearchSelectionOption } from '@/components/ui/form/search-selection';
import { getInitials } from '@/lib/utils';
import { diagnosesService } from '@/services/diagnoses.service';
import { followUpsService } from '@/services/follow-ups.service';
import { groupsService } from '@/services/groups.service';
import { studentsService } from '@/services/students.service';

export interface FollowUpStudentOption {
  id: number;
  fullName: string;
  classCode?: string | null;
}

export interface FollowUpFormModalProps {
  open: boolean;
  onClose: () => void;
  /**
   * Pass an existing follow-up row to activate **Edit** mode.
   * Omit (or pass `null`/`undefined`) for **Create** mode.
   */
  followUp?: FollowUpRow | null;
  /** Optional preloaded diagnoses catalog to avoid re-fetching on open. */
  diagnosesCatalog?: DiagnosisView[];
  onSuccess: (result: FollowUpRow) => void;
  onError?: (msg: string) => void;
}

export function FollowUpFormModal({
  open,
  onClose,
  followUp,
  diagnosesCatalog,
  onSuccess,
  onError,
}: FollowUpFormModalProps) {
  const isEditMode = Boolean(followUp);

  // Kind (Create mode only)
  const [kind, setKind] = useState<'INDIVIDUAL' | 'GROUP'>('INDIVIDUAL');

  // Beneficiary: Individual
  const [studentId, setStudentId] = useState<number | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<FollowUpStudentOption | null>(null);
  const [studentsList, setStudentsList] = useState<StudentSearchResult[]>([]);

  // Beneficiary: Group
  const [groupId, setGroupId] = useState<number | null>(null);
  const [groups, setGroups] = useState<GroupRow[]>([]);

  // Diagnosis
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>(diagnosesCatalog ?? []);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedDiagnosisIds, setSelectedDiagnosisIds] = useState<number[]>([]);

  // Fields
  const [titleAr, setTitleAr] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Initialize or reset form state when open or followUp changes
  useEffect(() => {
    if (!open) return;

    setErrorMsg(null);
    if (followUp) {
      setKind(followUp.kind ?? 'INDIVIDUAL');
      setStudentId(followUp.studentId ?? null);
      setSelectedStudent(
        followUp.studentId && followUp.studentName
          ? { id: followUp.studentId, fullName: followUp.studentName }
          : null,
      );
      setGroupId(followUp.groupId ?? null);
      setTitleAr(followUp.titleAr || '');
      setResourceUrl(followUp.resourceUrl ?? '');
      setSelectedDiagnosisIds(followUp.diagnosisId ? [followUp.diagnosisId] : []);
      setSelectedCategory('');
    } else {
      setKind('INDIVIDUAL');
      setStudentId(null);
      setSelectedStudent(null);
      setGroupId(null);
      setSelectedCategory('');
      setSelectedDiagnosisIds([]);
      setTitleAr('');
      setResourceUrl('');
    }
  }, [open, followUp]);

  // Seed category & matched manifestation IDs once diagnoses catalog loads in edit mode
  useEffect(() => {
    if (!open || !followUp || diagnoses.length === 0) return;

    if (followUp.diagnosisId) {
      const matched = diagnoses.find((d) => d.id === followUp.diagnosisId);
      if (matched) {
        setSelectedCategory((prev) => prev || matched.categoryAr);
      }
    }

    if (followUp.description) {
      const parts = followUp.description
        .split(/[,،•\n]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const matchedIds = parts
        .map((p) => diagnoses.find((d) => d.titleAr.trim() === p)?.id)
        .filter((id): id is number => typeof id === 'number');
      if (followUp.diagnosisId && !matchedIds.includes(followUp.diagnosisId)) {
        matchedIds.unshift(followUp.diagnosisId);
      }
      if (matchedIds.length > 0) {
        setSelectedDiagnosisIds(matchedIds);
      }
    }
  }, [open, followUp, diagnoses]);

  // Load lookups in parallel
  useEffect(() => {
    if (!open) return;
    Promise.all([
      diagnoses.length === 0 ? diagnosesService.list().catch(() => []) : Promise.resolve(null),
      !isEditMode && groups.length === 0
        ? groupsService.list({ limit: 100 }).catch(() => null)
        : Promise.resolve(null),
      !isEditMode && studentsList.length === 0
        ? studentsService.search('').catch(() => [])
        : Promise.resolve(null),
    ]).then(([dg, gr, st]) => {
      if (Array.isArray(dg)) setDiagnoses(dg);
      if (gr && Array.isArray(gr.items)) setGroups(gr.items);
      if (Array.isArray(st)) setStudentsList(st);
    });
  }, [open, isEditMode, diagnoses.length, groups.length, studentsList.length]);

  // Options for Student SearchSelection
  const studentOptions: SearchSelectionOption<FollowUpStudentOption>[] = useMemo(() => {
    const map = new Map<number, SearchSelectionOption<FollowUpStudentOption>>();
    if (selectedStudent) {
      map.set(selectedStudent.id, {
        value: selectedStudent.id,
        label: selectedStudent.fullName,
        description: selectedStudent.classCode
          ? `قسم ${formatClassCodeAr(selectedStudent.classCode)}`
          : 'متمدرس',
        badge: selectedStudent.classCode ? formatClassCodeAr(selectedStudent.classCode) : undefined,
        icon: (
          <span className="size-6 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
            {getInitials(selectedStudent.fullName, false)}
          </span>
        ),
        raw: selectedStudent,
      });
    }
    studentsList.forEach((st) => {
      map.set(st.id, {
        value: st.id,
        label: st.fullName,
        description: st.classCode
          ? `قسم ${formatClassCodeAr(st.classCode)}`
          : 'متمدرس',
        badge: st.classCode ? formatClassCodeAr(st.classCode) : undefined,
        icon: (
          <span className="size-6 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
            {getInitials(st.fullName, false)}
          </span>
        ),
        raw: { id: st.id, fullName: st.fullName, classCode: st.classCode },
      });
    });
    return Array.from(map.values());
  }, [studentsList, selectedStudent]);

  const handleStudentSearch = useCallback(
    async (query: string): Promise<SearchSelectionOption<FollowUpStudentOption>[]> => {
      try {
        const list = await studentsService.search(query.trim());
        return list.map((st) => ({
          value: st.id,
          label: st.fullName,
          description: st.classCode
            ? `قسم ${formatClassCodeAr(st.classCode)}`
            : 'متمدرس',
          badge: st.classCode ? formatClassCodeAr(st.classCode) : undefined,
          icon: (
            <span className="size-6 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
              {getInitials(st.fullName, false)}
            </span>
          ),
          raw: { id: st.id, fullName: st.fullName, classCode: st.classCode },
        }));
      } catch {
        return [];
      }
    },
    [],
  );

  // Options for Group SearchSelection
  const groupOptions: SearchSelectionOption<GroupRow>[] = useMemo(() => {
    return groups.map((g) => ({
      value: g.id,
      label: g.nameAr,
      description: `${g.membersCount} ${g.membersCount > 10 ? 'تلميذ' : 'تلاميذ'}`,
      badge: 'فوج إرشادي',
      badgeTone: 'purple' as const,
      icon: (
        <span className="size-6 rounded-full bg-purple-50 border border-purple-100 text-purple-700 font-bold text-[10px] flex items-center justify-center shrink-0">
          ف.ج
        </span>
      ),
      raw: g,
    }));
  }, [groups]);

  // Diagnosis category & item options
  const diagnosisCategoryOptions: SearchSelectionOption[] = useMemo(() => {
    const cats = Array.from(new Set(diagnoses.map((d) => d.categoryAr).filter(Boolean)));
    return cats.map((cat) => ({
      value: cat,
      label: cat,
      badge: 'تشخيص',
      badgeTone: 'purple' as const,
      icon: <Stethoscope className="size-4 text-purple-600 shrink-0" />,
    }));
  }, [diagnoses]);

  const manifestationOptions: SearchSelectionOption[] = useMemo(() => {
    const list = selectedCategory
      ? diagnoses.filter((d) => d.categoryAr === selectedCategory)
      : diagnoses;

    const mapped: SearchSelectionOption[] = list.map((d) => ({
      value: d.id,
      label: d.titleAr,
      description: d.descriptionAr ?? d.categoryAr,
      badge: d.categoryAr,
      badgeTone: 'purple' as const,
      icon: <Stethoscope className="size-4 text-purple-600 shrink-0" />,
      raw: d,
    }));

    // Ensure currently selected diagnosis in edit mode is visible even before catalog loads
    if (
      followUp?.diagnosisId &&
      followUp.diagnosisTitle &&
      !mapped.some((m) => m.value === followUp.diagnosisId)
    ) {
      mapped.unshift({
        value: followUp.diagnosisId,
        label: followUp.diagnosisTitle,
        description: 'التشخيص الحالي',
        badge: 'حالي',
        badgeTone: 'purple' as const,
        icon: <Stethoscope className="size-4 text-purple-600 shrink-0" />,
      });
    }

    return mapped;
  }, [diagnoses, selectedCategory, followUp]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isEditMode) {
      if (!titleAr.trim()) {
        const msg = 'يرجى إدخال عنوان المتابعة.';
        setErrorMsg(msg);
        onError?.(msg);
        return;
      }
    } else {
      if (kind === 'INDIVIDUAL' && !studentId) {
        const msg = 'يرجى اختيار التلميذ أولاً.';
        setErrorMsg(msg);
        onError?.(msg);
        return;
      }
      if (kind === 'GROUP' && !groupId) {
        const msg = 'يرجى اختيار الفوج أولاً.';
        setErrorMsg(msg);
        onError?.(msg);
        return;
      }
    }

    if (selectedDiagnosisIds.length === 0) {
      const msg = 'يرجى اختيار مظهر تشخيصي واحد على الأقل.';
      setErrorMsg(msg);
      onError?.(msg);
      return;
    }

    setSubmitting(true);
    try {
      const primaryDiagnosisId =
        selectedDiagnosisIds.length > 0 ? selectedDiagnosisIds[0]! : null;
      const derivedDescription =
        selectedDiagnosisIds
          .map((id) => diagnoses.find((d) => d.id === id)?.titleAr)
          .filter((t): t is string => Boolean(t))
          .join('، ') || null;

      let result: FollowUpRow;
      if (isEditMode && followUp) {
        result = await followUpsService.update(followUp.id, {
          titleAr: titleAr.trim(),
          diagnosisId: primaryDiagnosisId,
          description: derivedDescription,
          resourceUrl: resourceUrl.trim() || null,
        });
      } else {
        result = await followUpsService.create({
          kind,
          studentId: kind === 'INDIVIDUAL' ? studentId! : undefined,
          groupId: kind === 'GROUP' ? groupId! : undefined,
          diagnosisId: primaryDiagnosisId ?? undefined,
          titleAr: titleAr.trim() || undefined,
          description: derivedDescription ?? undefined,
          resourceUrl: resourceUrl.trim() || undefined,
        });
      }

      onSuccess(result);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : isEditMode
            ? 'فشل تحديث المتابعة.'
            : 'فشل إنشاء المتابعة.';
      setErrorMsg(msg);
      onError?.(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-start">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-slate-900">
                {isEditMode
                  ? `تعديل المتابعة رقم ${followUp!.number}`
                  : 'فتح متابعة جديدة'}
              </h2>
              {isEditMode && (
                <span className="rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 font-mono text-xs font-bold text-[#1D4ED8]">
                  #{followUp!.number}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {isEditMode
                ? 'تحديث عنوان المتابعة، التشخيص التربوي، والأعراض المرصودة.'
                : 'أنشئ حالة متابعة لتلميذ أو مجموعة وسجّل المقابلات المرتبطة بها.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="text-slate-400 hover:text-slate-700 size-8 flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            title="إغلاق"
            aria-label="إغلاق"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-5">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {errorMsg}
              </div>
            )}

            {/* 1. نوع المتابعة والمستفيد (Create mode only) */}
            {!isEditMode && (
              <>
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-800">
                    نوع المتابعة <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-3.5">
                    <button
                      type="button"
                      onClick={() => setKind('INDIVIDUAL')}
                      className={`w-full text-start cursor-pointer rounded-2xl border p-3.5 transition-colors flex items-center justify-between ${
                        kind === 'INDIVIDUAL'
                          ? 'border-[#1E293B] bg-white ring-1 ring-[#1E293B] shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`size-4 rounded-full border flex items-center justify-center shrink-0 ${
                            kind === 'INDIVIDUAL' ? 'border-[#1E293B]' : 'border-slate-300'
                          }`}
                        >
                          {kind === 'INDIVIDUAL' && (
                            <div className="size-2 rounded-full bg-[#1E293B]" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900">فردية (تلميذ واحد)</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">متابعة تربوية فردية</div>
                        </div>
                      </div>
                      <span className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <User className="size-4.5" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setKind('GROUP')}
                      className={`w-full text-start cursor-pointer rounded-2xl border p-3.5 transition-colors flex items-center justify-between ${
                        kind === 'GROUP'
                          ? 'border-[#1E293B] bg-white ring-1 ring-[#1E293B] shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`size-4 rounded-full border flex items-center justify-center shrink-0 ${
                            kind === 'GROUP' ? 'border-[#1E293B]' : 'border-slate-300'
                          }`}
                        >
                          {kind === 'GROUP' && (
                            <div className="size-2 rounded-full bg-[#1E293B]" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900">جماعية (فوج تلاميذ)</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">متابعة لفوج إرشادي</div>
                        </div>
                      </div>
                      <span className="size-9 rounded-xl bg-[#1E293B] text-white flex items-center justify-center shrink-0">
                        <Users className="size-4.5" />
                      </span>
                    </button>
                  </div>
                </div>

                {/* 2. الطرف المستفيد */}
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <span className="text-blue-600 text-sm">•</span> الطرف المستفيد
                  </div>

                  {kind === 'INDIVIDUAL' ? (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700">
                        التلميذ المعني <span className="text-red-500">*</span>
                      </label>
                      <SearchSelection
                        mode="single"
                        variant="dropdown"
                        value={studentId ?? ''}
                        options={studentOptions}
                        onSearch={handleStudentSearch}
                        onChange={(val, opt) => {
                          const selected = Array.isArray(opt) ? opt[0] : opt;
                          if (!val) {
                            setStudentId(null);
                            setSelectedStudent(null);
                          } else {
                            setStudentId(Number(val));
                            setSelectedStudent(
                              (selected?.raw as FollowUpStudentOption | undefined) ?? {
                                id: Number(val),
                                fullName: selected?.label ?? '',
                              },
                            );
                          }
                        }}
                        placeholder="ابحث بالاسم أو القسم أو اختر من القائمة..."
                        searchPlaceholder="ابحث بالاسم أو القسم..."
                        noResultsText="لا توجد نتائج مطابقة"
                        clearable
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700">
                        الفوج الإرشادي المعني <span className="text-red-500">*</span>
                      </label>
                      <SearchSelection
                        mode="single"
                        variant="dropdown"
                        value={groupId ?? ''}
                        options={groupOptions}
                        onChange={(val) => {
                          setGroupId(val ? Number(val) : null);
                        }}
                        placeholder="ابحث عن فوج إرشادي..."
                        searchPlaceholder="ابحث باسم الفوج..."
                        noResultsText="لا توجد أفواج مطابقة"
                        clearable
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {/* 3. التفاصيل والتشخيص */}
            <div className="space-y-3 pt-1">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <span className="text-blue-600 text-sm">•</span> تفاصيل المتابعة والتشخيص
              </div>

              {/* عنوان المتابعة */}
              <div className="space-y-1.5">
                <label
                  htmlFor="followup-title"
                  className="block text-xs font-semibold text-slate-700"
                >
                  عنوان المتابعة {isEditMode && <span className="text-red-500">*</span>}
                </label>
                <input
                  id="followup-title"
                  type="text"
                  value={titleAr}
                  onChange={(e) => setTitleAr(e.target.value)}
                  placeholder={
                    isEditMode
                      ? 'مثال: متابعة تحصيل دراسي'
                      : 'مثال: متابعة ضعف التحصيل (اختياري — يُولّد تلقائياً عند الترك فارغاً)'
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400 shadow-xs"
                />
              </div>

              {/* 1. اختيار التشخيص (المجال) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  التشخيص (المجال)
                </label>
                <SearchSelection
                  mode="single"
                  variant="dropdown"
                  value={selectedCategory}
                  onChange={(val) => {
                    const cat = val ? String(val) : '';
                    setSelectedCategory(cat);
                    const validIds = selectedDiagnosisIds.filter((id) => {
                      const d = diagnoses.find((item) => item.id === id);
                      return d && (!cat || d.categoryAr === cat);
                    });
                    setSelectedDiagnosisIds(validIds);
                  }}
                  options={diagnosisCategoryOptions}
                  placeholder="ابحث واختر التشخيص..."
                  searchPlaceholder="ابحث في قائمة التشخيصات..."
                  clearable={true}
                  emptyText="لا توجد تشخيصات متاحة"
                  noResultsText="لا توجد نتائج مطابقة للبحث"
                />
              </div>

              {/* 2. مظاهر التشخيص المتفرعة منه */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  مظاهر التشخيص المتفرعة منه <span className="text-red-500">*</span>
                </label>
                <SearchSelection
                  mode="multiple"
                  variant="dropdown"
                  value={selectedDiagnosisIds}
                  onChange={(val) => {
                    const ids = Array.isArray(val) ? val.map(Number) : [];
                    setSelectedDiagnosisIds(ids);
                  }}
                  options={manifestationOptions}
                  placeholder="اختر مظاهر تشخيصية للمتابعة..."
                  searchPlaceholder="ابحث بالاسم أو الوصف..."
                  clearable
                  emptyText={
                    selectedCategory
                      ? 'لا توجد مظاهر لهذا التشخيص'
                      : 'اختر تشخيصاً أولاً أو ابحث مباشرة في كل المظاهر'
                  }
                  noResultsText="لا توجد نتائج مطابقة للبحث"
                />
              </div>

              {/* المرجع الخارجي */}
              <div className="space-y-1.5">
                <label
                  htmlFor="followup-resource-url"
                  className="block text-xs font-semibold text-slate-700"
                >
                  المرجع الخارجي (اختياري)
                </label>
                <input
                  id="followup-resource-url"
                  type="url"
                  dir="ltr"
                  value={resourceUrl}
                  onChange={(e) => setResourceUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400 shadow-xs"
                />
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              إلغاء
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
            >
              {submitting && <Loader2 className="size-3.5 animate-spin" />}
              {isEditMode ? 'حفظ التعديلات' : 'فتح المتابعة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
