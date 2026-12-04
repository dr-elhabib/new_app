'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Loader2,
  Stethoscope,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  ClassRow,
  DiagnosisView,
  FollowUpRow,
  GroupRow,
  InterviewCreateRequest,
  InterviewUpdateInput,
  InterviewView,
  StudentSearchResult,
} from '@oriachad/shared';
import {
  formatClassCodeAr,
  formatClassLabelAr,
  isParentInterview,
  PARENT_INTERVIEW_PREFIX,
} from '@oriachad/shared';
import { SearchSelection, type SearchSelectionOption } from '@/components/ui/form/search-selection';
import { getInitials } from '@/lib/utils';
import { classesService } from '@/services/classes.service';
import { diagnosesService } from '@/services/diagnoses.service';
import { followUpsService } from '@/services/follow-ups.service';
import { groupsService } from '@/services/groups.service';
import { interviewsService } from '@/services/interviews.service';
import { studentsService } from '@/services/students.service';

export interface StudentOption {
  id: number;
  fullName: string;
  classCode?: string | null;
}

export interface GroupClassOption {
  id: string;
  type: 'GROUP' | 'CLASS';
  rawId: number;
  title: string;
  subtitle: string;
  badge: string;
  initials: string;
}

export interface InterviewFormModalProps {
  open: boolean;
  onClose: () => void;
  /** Pass an existing interview for Edit mode; omit or pass undefined for Create mode. */
  interview?: InterviewView | null;
  /** Optional next formatted sequential number for display in Create mode. */
  nextFormattedNum?: string;
  /** Optional preloaded diagnoses catalog to avoid re-fetching on open. */
  diagnosesCatalog?: DiagnosisView[];
  onSuccess: (result: InterviewView, startImmediately?: boolean) => void;
  onError?: (msg: string) => void;
}

export function InterviewFormModal({
  open,
  onClose,
  interview,
  nextFormattedNum,
  diagnosesCatalog,
  onSuccess,
  onError: _onError,
}: InterviewFormModalProps) {
  const isEditMode = Boolean(interview);

  const [kind, setKind] = useState<'INDIVIDUAL' | 'GROUP'>('INDIVIDUAL');
  const [withParent, setWithParent] = useState(false);
  const [startImmediately, setStartImmediately] = useState(false);

  // Beneficiary: Individual
  const [studentId, setStudentId] = useState<number | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<StudentOption | null>(null);
  const [studentsList, setStudentsList] = useState<StudentSearchResult[]>([]);

  // Beneficiary: Group / Class
  const [groupId, setGroupId] = useState<number | '' | null>('');
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [selectedGroupTitle, setSelectedGroupTitle] = useState('');
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [classesList, setClassesList] = useState<ClassRow[]>([]);

  // Scheduling
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');

  // Diagnosis
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>(diagnosesCatalog ?? []);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedDiagnosisIds, setSelectedDiagnosisIds] = useState<number[]>([]);

  // Notes & Follow-up
  const [notes, setNotes] = useState('');
  const [followUps, setFollowUps] = useState<FollowUpRow[]>([]);
  const [followUpId, setFollowUpId] = useState<number | ''>('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Initialize or reset form state when open or interview changes
  useEffect(() => {
    if (!open) return;
    setFormError(null);

    if (interview) {
      setKind(interview.kind);
      setWithParent(isParentInterview(interview));
      setStartImmediately(false);
      setStudentId(interview.studentId ?? null);
      setSelectedStudent(
        interview.student
          ? {
              id: interview.student.id,
              fullName: interview.student.fullName,
              classCode: interview.student.classCode,
            }
          : null,
      );
      setGroupId(interview.groupId ?? '');
      setSelectedClassId(null);
      setSelectedGroupTitle(interview.group?.nameAr ?? '');

      if (interview.scheduledAt) {
        const d = new Date(interview.scheduledAt);
        setScheduledDate(d.toISOString().slice(0, 10));
        setScheduledTime(d.toTimeString().slice(0, 5));
      } else {
        setScheduledDate('');
        setScheduledTime('');
      }

      setSelectedCategory(interview.diagnosisSnapshot?.categoryAr ?? '');
      const initialDiagnosisIds =
        interview.diagnosisIds && interview.diagnosisIds.length > 0
          ? interview.diagnosisIds
          : interview.diagnosisSnapshot?.diagnosisIds && interview.diagnosisSnapshot.diagnosisIds.length > 0
            ? interview.diagnosisSnapshot.diagnosisIds
            : interview.diagnosisSnapshot?.items && interview.diagnosisSnapshot.items.length > 0
              ? interview.diagnosisSnapshot.items.map((it) => it.id)
              : interview.diagnosisSnapshot?.id
                ? [interview.diagnosisSnapshot.id]
                : [];
      setSelectedDiagnosisIds(initialDiagnosisIds);
      setNotes(
        interview.notes
          ? interview.notes.startsWith(PARENT_INTERVIEW_PREFIX)
            ? interview.notes.slice(PARENT_INTERVIEW_PREFIX.length).trim()
            : interview.notes
          : '',
      );
      setFollowUpId('');
    } else {
      setKind('INDIVIDUAL');
      setWithParent(false);
      setStartImmediately(false);
      setStudentId(null);
      setSelectedStudent(null);
      setGroupId('');
      setSelectedClassId(null);
      setSelectedGroupTitle('');
      setScheduledDate('');
      setScheduledTime('');
      setSelectedCategory('');
      setSelectedDiagnosisIds([]);
      setNotes('');
      setFollowUpId('');
    }
  }, [open, interview]);

  // Load lookups in parallel
  useEffect(() => {
    if (!open) return;
    Promise.all([
      diagnoses.length === 0 ? diagnosesService.list().catch(() => []) : Promise.resolve(null),
      groups.length === 0 ? groupsService.list({ limit: 100 }).catch(() => null) : Promise.resolve(null),
      classesList.length === 0 ? classesService.list().catch(() => []) : Promise.resolve(null),
      studentsList.length === 0 ? studentsService.search('').catch(() => []) : Promise.resolve(null),
      !isEditMode && followUps.length === 0
        ? followUpsService.list({ status: 'OPEN', limit: 100 }).catch(() => null)
        : Promise.resolve(null),
    ]).then(([dg, gr, cl, st, fu]) => {
      if (dg) setDiagnoses(dg);
      if (gr) setGroups(gr.items);
      if (cl) setClassesList(cl);
      if (st) setStudentsList(st);
      if (fu) setFollowUps(fu.items);
    });
  }, [open, isEditMode, diagnoses.length, groups.length, classesList.length, studentsList.length, followUps.length]);

  // Options for Student SearchSelection with full Arabic class name
  const studentOptions: SearchSelectionOption<StudentOption>[] = useMemo(() => {
    const map = new Map<number, SearchSelectionOption<StudentOption>>();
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
    async (query: string): Promise<SearchSelectionOption<StudentOption>[]> => {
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

  // Derived options for Group/Class SearchSelection with full Arabic class name
  const availableGroupsAndClasses: GroupClassOption[] = useMemo(() => {
    const items: GroupClassOption[] = [];
    if (groupId && typeof groupId === 'number' && selectedGroupTitle) {
      items.push({
        id: `group-${groupId}`,
        type: 'GROUP',
        rawId: groupId,
        title: selectedGroupTitle,
        subtitle: 'فوج إرشادي',
        badge: 'فوج إرشادي',
        initials: 'إرشاد',
      });
    }
    classesList.forEach((c, idx) => {
      const fullArabicClass = formatClassCodeAr(c.code);
      items.push({
        id: `class-${c.id}`,
        type: 'CLASS',
        rawId: c.id,
        title: `قسم ${formatClassLabelAr(c.code, c.specialtyNameAr)} (${c.headcount} ${c.headcount > 10 ? 'تلميذ' : 'تلاميذ'})`,
        subtitle: `${c.levelNameAr} ${c.streamNameAr ? `• ${c.streamNameAr}` : ''}`,
        badge: fullArabicClass,
        initials: `ف.${idx + 1}`,
      });
    });
    groups.forEach((g, idx) => {
      if (items.some((it) => it.id === `group-${g.id}`)) return;
      items.push({
        id: `group-${g.id}`,
        type: 'GROUP',
        rawId: g.id,
        title: g.nameAr,
        subtitle: `${g.membersCount} ${g.membersCount > 10 ? 'تلميذ' : 'تلاميذ'}`,
        badge: 'فوج إرشادي',
        initials: `ب.${idx + 1}`,
      });
    });
    return items;
  }, [classesList, groups, groupId, selectedGroupTitle]);

  const groupOptions: SearchSelectionOption<GroupClassOption>[] = useMemo(() => {
    return availableGroupsAndClasses.map((item) => ({
      value: item.id,
      label: item.title,
      description: item.subtitle,
      badge: item.badge,
      badgeTone: item.type === 'GROUP' ? ('purple' as const) : ('blue' as const),
      icon: (
        <span className="size-6 rounded-full bg-purple-50 border border-purple-100 text-purple-700 font-bold text-[10px] flex items-center justify-center shrink-0">
          {item.type === 'GROUP' ? 'ف.ج' : 'ق'}
        </span>
      ),
      raw: item,
    }));
  }, [availableGroupsAndClasses]);

  // Diagnosis options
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

    return list.map((d) => ({
      value: d.id,
      label: d.titleAr,
      description: d.descriptionAr ?? d.categoryAr,
      badge: d.categoryAr,
      badgeTone: 'purple' as const,
      icon: <Stethoscope className="size-4 text-purple-600 shrink-0" />,
      raw: d,
    }));
  }, [diagnoses, selectedCategory]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (kind === 'INDIVIDUAL' && !studentId) {
      setFormError('يرجى اختيار التلميذ أولاً.');
      return;
    }
    if (kind === 'GROUP' && !groupId && !selectedClassId) {
      setFormError('يرجى اختيار الفوج أو القسم أولاً.');
      return;
    }

    setSubmitting(true);
    try {
      let members: number[] | undefined;
      let finalGroupId: number | null = null;

      if (kind === 'GROUP') {
        if (groupId) {
          finalGroupId = Number(groupId);
          const gView = await groupsService.getById(finalGroupId);
          members = gView.members.map((m) => m.studentId);
        } else if (selectedClassId) {
          const classStudents = await studentsService.list({ classId: selectedClassId, limit: 100 });
          members = classStudents.items.map((s) => s.id);
        }
      }

      const scheduledAtIso = scheduledDate
        ? new Date(`${scheduledDate}T${scheduledTime || '09:00'}`).toISOString()
        : null;

      const notesToSave = notes.trim() || null;

      if (isEditMode && interview) {
        const body: InterviewUpdateInput = {
          kind,
          withParent: kind === 'INDIVIDUAL' ? withParent : false,
          studentId: kind === 'INDIVIDUAL' ? studentId : null,
          groupId: kind === 'GROUP' ? finalGroupId : null,
          studentIds: members,
          scheduledAt: scheduledAtIso,
          diagnosisId: selectedDiagnosisIds.length > 0 ? selectedDiagnosisIds[0]! : null,
          diagnosisIds: selectedDiagnosisIds,
          notes: notesToSave,
        };

        const updated = await interviewsService.update(interview.id, body);
        onSuccess(updated);
        onClose();
      } else {
        const body: InterviewCreateRequest = {
          kind,
          withParent: kind === 'INDIVIDUAL' ? withParent : false,
          studentId: kind === 'INDIVIDUAL' ? studentId! : undefined,
          groupId: kind === 'GROUP' ? (finalGroupId ?? undefined) : undefined,
          studentIds: members,
          scheduledAt: scheduledAtIso || undefined,
          diagnosisId: selectedDiagnosisIds.length > 0 ? selectedDiagnosisIds[0]! : undefined,
          diagnosisIds: selectedDiagnosisIds.length > 0 ? selectedDiagnosisIds : undefined,
          followUpId: followUpId ? Number(followUpId) : undefined,
          notes: notesToSave || undefined,
        };

        const created = await interviewsService.create(body);

        onSuccess(created, startImmediately);
        onClose();
      }
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : isEditMode ? 'فشل تعديل المقابلة.' : 'فشل إنشاء المقابلة.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  const headerBadge = isEditMode
    ? interview?.formattedNumber ?? (interview?.number ? String(interview.number) : '')
    : nextFormattedNum;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-start">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-slate-900">
                {isEditMode ? 'تعديل بيانات المقابلة' : 'برمجة مقابلة جديدة'}
              </h2>
              {headerBadge && (
                <span className="rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 font-mono text-xs font-bold text-[#1D4ED8]">
                  {headerBadge}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {isEditMode
                ? 'تعديل تفاصيل وبرمجة المقابلة الإرشادية والطرف المستفيد'
                : 'سيتم توليد الرقم الترتيبي السنوي للمقابلة تلقائياً عند الإنشاء.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 size-8 flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            title="إغلاق"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-5">
            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
              >
                {formError}
              </div>
            )}
            {/* 1. نوع المقابلة */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-800">
                نوع المقابلة <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-3.5">
                {/* فردية */}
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
                      <div className="text-[11px] text-slate-400 mt-0.5">جلسة استماع ومتابعة فردية</div>
                    </div>
                  </div>
                  <span className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <User className="size-4.5" />
                  </span>
                </button>

                {/* جماعية */}
                <button
                  type="button"
                  onClick={() => {
                    setKind('GROUP');
                    setFollowUpId('');
                  }}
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
                      <div className="text-[11px] text-slate-400 mt-0.5">حصة توجيه أو مرافقة لفوج/قسم</div>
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
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      التلميذ المعني <span className="text-red-500">*</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 hover:text-slate-900 select-none">
                      <input
                        type="checkbox"
                        checked={withParent}
                        onChange={(e) => setWithParent(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      بحضور ولي الأمر
                    </label>
                  </div>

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
                          (selected?.raw as StudentOption | undefined) ?? {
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
                    الفوج أو القسم المعني <span className="text-red-500">*</span>
                  </label>

                  <SearchSelection
                    mode="single"
                    variant="dropdown"
                    value={
                      selectedClassId
                        ? `class-${selectedClassId}`
                        : groupId
                          ? `group-${groupId}`
                          : ''
                    }
                    options={groupOptions}
                    onChange={(val, opt) => {
                      const selected = Array.isArray(opt) ? opt[0] : opt;
                      const raw = selected?.raw as GroupClassOption | undefined;
                      if (!val || !raw) {
                        setGroupId('');
                        setSelectedClassId(null);
                        setSelectedGroupTitle('');
                      } else if (raw.type === 'CLASS') {
                        setSelectedClassId(raw.rawId);
                        setGroupId('');
                        setSelectedGroupTitle(raw.title);
                      } else {
                        setGroupId(raw.rawId);
                        setSelectedClassId(null);
                        setSelectedGroupTitle(raw.title);
                      }
                    }}
                    placeholder="ابحث عن فوج أو قسم تربوي..."
                    searchPlaceholder="ابحث باسم القسم أو الفوج..."
                    noResultsText="لا توجد أقسام أو أفواج مطابقة"
                    clearable
                  />
                </div>
              )}
            </div>

            {/* 3. التفاصيل والبرمجة */}
            <div className="space-y-3 pt-1">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <span className="text-blue-600 text-sm">•</span> التفاصيل والبرمجة
              </div>

              {/* 1. اختيار التشخيص (المجال) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">التشخيص (المجال)</label>
                <SearchSelection
                  mode="single"
                  variant="dropdown"
                  value={selectedCategory}
                  onChange={(val) => {
                    const cat = val ? String(val) : '';
                    setSelectedCategory(cat);
                    const validIds = selectedDiagnosisIds.filter((id) => {
                      const d = diagnoses.find((item) => item.id === id);
                      return d && d.categoryAr === cat;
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
                  مظاهر التشخيص المتفرعة منه (اختياري)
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
                  placeholder="اختر مظاهر تشخيصية للجلسة..."
                  searchPlaceholder="ابحث بالاسم أو الوصف..."
                  emptyText={
                    selectedCategory
                      ? 'لا توجد مظاهر لهذا التشخيص'
                      : 'اختر تشخيصاً أولاً أو ابحث مباشرة في كل المظاهر'
                  }
                  noResultsText="لا توجد نتائج مطابقة للبحث"
                />
              </div>

              {/* 3. التوقيت المبرمج */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-600">
                    التاريخ المبرمج
                  </label>
                  <div className="relative">
                    <Calendar className="absolute start-3 top-2.5 size-3.5 text-slate-400 pointer-events-none" />
                    <input
                      type="date"
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white ps-8 pe-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-400 shadow-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-600">
                    التوقيت
                  </label>
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-400 shadow-xs"
                  />
                </div>
              </div>

              {/* 4. ربط بوضعية متابعة مفتوحة (Create mode only) */}
              {!isEditMode && kind === 'INDIVIDUAL' && followUps.length > 0 && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-600">
                    ربط بوضعية متابعة مفتوحة (اختياري)
                  </label>
                  <select
                    value={followUpId}
                    onChange={(e) => setFollowUpId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-400 shadow-xs"
                  >
                    <option value="">بدون ربط (مقابلة مستقلة)</option>
                    {followUps.map((fu) => (
                      <option key={fu.id} value={fu.id}>
                        متابعة #{fu.number}: {fu.titleAr} ({fu.studentName ?? 'طالب غير محدد'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* 5. ملاحظات توجيهية أولية */}
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600">
                  {isEditMode ? 'الملاحظات الأولية' : 'ملاحظات أولية (اختياري)'}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="سياق المقابلة أو سبب الاستدعاء أو ملاحظة مختصرة..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400 resize-none shadow-xs"
                />
              </div>

              {/* 6. بدء المقابلة فوراً (Create mode only) */}
              {!isEditMode && (
                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3">
                  <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-blue-900 select-none">
                    <input
                      type="checkbox"
                      checked={startImmediately}
                      onChange={(e) => setStartImmediately(e.target.checked)}
                      className="rounded border-blue-300 text-blue-600 focus:ring-blue-500"
                    />
                    بدء المقابلة فوراً بعد الإنشاء (الانتقال مباشرة لشاشة الإجراء)
                  </label>
                </div>
              )}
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
              {isEditMode
                ? 'حفظ التعديلات'
                : startImmediately
                  ? 'بدء المقابلة فوراً'
                  : 'برمجة المقابلة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
