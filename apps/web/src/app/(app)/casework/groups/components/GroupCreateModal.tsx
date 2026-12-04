'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Loader2,
  Users,
  X,
} from 'lucide-react';
import type {
  ClassRow,
  GroupCreateInput,
  GroupView,
  StudentSearchResult,
} from '@oriachad/shared';
import { formatClassCodeAr, formatClassLabelAr } from '@oriachad/shared';
import { SearchSelection, type SearchSelectionOption } from '@/components/ui/form/search-selection';
import { getInitials } from '@/lib/utils';
import { classesService } from '@/services/classes.service';
import { groupsService } from '@/services/groups.service';
import { studentsService } from '@/services/students.service';

export type GroupCreateMode = 'CLASS' | 'LIST';

export interface GroupCreateModalProps {
  open: boolean;
  onClose: () => void;
  /** Pass an existing group to edit its members via PUT /groups/:id/members; omit for Create mode. */
  group?: GroupView | null;
  onSuccess: (group: GroupView) => void;
  onError?: (msg: string) => void;
}

export function GroupCreateModal({
  open,
  onClose,
  group,
  onSuccess,
  onError,
}: GroupCreateModalProps) {
  const isEditMode = Boolean(group);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mode, setMode] = useState<GroupCreateMode>('CLASS');
  const [nameAr, setNameAr] = useState('');

  // Lookups
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [studentsList, setStudentsList] = useState<StudentSearchResult[]>([]);

  // Selections
  const [classIds, setClassIds] = useState<number[]>([]);
  const [studentIds, setStudentIds] = useState<number[]>([]);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (group) {
      setNameAr(group.nameAr);
      setMode('LIST');
      setClassIds([]);
      setStudentIds(group.members.map((m) => m.studentId));
    } else {
      setNameAr('');
      setMode('CLASS');
      setClassIds([]);
      setStudentIds([]);
    }
  }, [open, group]);

  useEffect(() => {
    if (!open) return;
    Promise.all([
      !isEditMode && classes.length === 0 ? classesService.list().catch(() => []) : Promise.resolve(null),
      studentsList.length === 0 ? studentsService.search('').catch(() => []) : Promise.resolve(null),
    ]).then(([cl, st]) => {
      if (Array.isArray(cl)) setClasses(cl);
      if (Array.isArray(st)) setStudentsList(st);
    });
  }, [open, isEditMode, classes.length, studentsList.length]);

  const classOptions: SearchSelectionOption<ClassRow>[] = useMemo(() => {
    return classes.map((c) => {
      return {
        value: c.id,
        label: `قسم ${formatClassLabelAr(c.code, c.specialtyNameAr)}`,
        description: `${c.levelNameAr}${c.streamNameAr ? ` · ${c.streamNameAr}` : ''}`,
        badge: `${c.headcount} تلميذ`,
        badgeTone: 'blue' as const,
        icon: (
          <span className="size-6 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
            ق
          </span>
        ),
        raw: c,
      };
    });
  }, [classes]);

  const studentOptions: SearchSelectionOption[] = useMemo(() => {
    const map = new Map<number, SearchSelectionOption>();
    if (group) {
      group.members.forEach((m) => {
        map.set(m.studentId, {
          value: m.studentId,
          label: m.fullName,
          description: 'عضو حالي في الفوج',
          icon: (
            <span className="size-6 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
              {getInitials(m.fullName, false)}
            </span>
          ),
        });
      });
    }
    studentsList.forEach((st) => {
      if (map.has(st.id)) return;
      map.set(st.id, {
        value: st.id,
        label: st.fullName,
        description: st.classCode ? `قسم ${formatClassCodeAr(st.classCode)}` : 'متمدرس',
        badge: st.classCode ? formatClassCodeAr(st.classCode) : undefined,
        icon: (
          <span className="size-6 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
            {getInitials(st.fullName, false)}
          </span>
        ),
      });
    });
    return Array.from(map.values());
  }, [studentsList, group]);

  const handleStudentSearch = useCallback(async (query: string): Promise<SearchSelectionOption[]> => {
    try {
      const list = await studentsService.search(query.trim());
      return list.map((st) => ({
        value: st.id,
        label: st.fullName,
        description: st.classCode ? `قسم ${formatClassCodeAr(st.classCode)}` : 'متمدرس',
        badge: st.classCode ? formatClassCodeAr(st.classCode) : undefined,
        icon: (
          <span className="size-6 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
            {getInitials(st.fullName, false)}
          </span>
        ),
      }));
    } catch {
      return [];
    }
  }, []);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isEditMode && group) {
      setSubmitting(true);
      try {
        const updated = await groupsService.setMembers(group.id, { studentIds });
        onSuccess(updated);
        onClose();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'تعذّر تحديث أعضاء الفوج.';
        setErrorMsg(msg);
        onError?.(msg);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const trimmedName = nameAr.trim();
    if (!trimmedName) {
      const msg = 'يرجى إدخال اسم الفوج.';
      setErrorMsg(msg);
      onError?.(msg);
      return;
    }

    if (mode === 'CLASS' && classIds.length === 0) {
      const msg = 'يرجى اختيار قسم واحد على الأقل.';
      setErrorMsg(msg);
      onError?.(msg);
      return;
    }
    if (mode === 'LIST' && studentIds.length === 0) {
      const msg = 'يرجى اختيار تلميذ واحد على الأقل.';
      setErrorMsg(msg);
      onError?.(msg);
      return;
    }

    const body: GroupCreateInput =
      mode === 'CLASS'
        ? { source: 'CLASS', nameAr: trimmedName, classIds }
        : { source: 'LIST', nameAr: trimmedName, studentIds };

    setSubmitting(true);
    try {
      const g = await groupsService.create(body);
      onSuccess(g);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'تعذّر إنشاء الفوج.';
      setErrorMsg(msg);
      onError?.(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-start">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-slate-900">
                {isEditMode ? `تعديل أعضاء الفوج: ${group!.nameAr}` : 'إنشاء فوج إرشاد جديد'}
              </h2>
              {isEditMode && (
                <span className="rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 font-mono text-xs font-bold text-[#1D4ED8]">
                  {studentIds.length} تلميذ
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {isEditMode
                ? 'أضف أو أزل التلاميذ المنتمين لهذا الفوج الإرشادي.'
                : 'أنشئ فوجاً إرشادياً من الأقسام التربوية أو عبر اختيار التلاميذ.'}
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

            {!isEditMode && (
              <>
                {/* 1. اسم الفوج */}
                <div className="space-y-1.5">
                  <label htmlFor="group-name" className="block text-xs font-bold text-slate-800">
                    اسم الفوج <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="group-name"
                    type="text"
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    placeholder="مثال: فوج المتأخرين دراسياً في مادة الرياضيات"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400 shadow-xs"
                  />
                </div>

                {/* 2. طريقة تحديد أعضاء الفوج */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-800">
                    طريقة تحديد أعضاء الفوج <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="tablist">
                    {(
                      [
                        {
                          id: 'CLASS' as const,
                          title: 'من قسم',
                          subtitle: 'استيراد أقسام كاملة',
                          icon: <Building2 className="size-4" />,
                          iconBg: 'bg-blue-50 text-blue-600',
                        },
                        {
                          id: 'LIST' as const,
                          title: 'اختيار التلاميذ',
                          subtitle: 'انتقاء فردي مرن',
                          icon: <Users className="size-4" />,
                          iconBg: 'bg-[#1E293B] text-white',
                        },
                      ]
                    ).map((item) => {
                      const active = mode === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setMode(item.id)}
                          className={`w-full text-start cursor-pointer rounded-2xl border p-3.5 transition-colors flex items-center justify-between gap-2 ${
                            active
                              ? 'border-[#1E293B] bg-white ring-1 ring-[#1E293B] shadow-xs'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`size-4 rounded-full border flex items-center justify-center shrink-0 ${
                                active ? 'border-[#1E293B]' : 'border-slate-300'
                              }`}
                            >
                              {active && <div className="size-2 rounded-full bg-[#1E293B]" />}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                                {item.subtitle}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${item.iconBg}`}
                          >
                            {item.icon}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* 3. اختيار الأعضاء حسب الطريقة */}
            {!isEditMode && mode === 'CLASS' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  الأقسام التربوية <span className="text-red-500">*</span>
                </label>
                <SearchSelection
                  mode="multiple"
                  variant="dropdown"
                  value={classIds}
                  onChange={(val) => {
                    setClassIds(Array.isArray(val) ? val.map(Number) : []);
                  }}
                  options={classOptions}
                  placeholder="ابحث واختر الأقسام التربوية..."
                  searchPlaceholder="ابحث باسم القسم أو المستوى..."
                  clearable
                  emptyText="لا توجد أقسام مسجلة"
                  noResultsText="لا توجد أقسام مطابقة للبحث"
                />
              </div>
            )}

            {(isEditMode || mode === 'LIST') && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  التلاميذ المعنيون {!isEditMode && <span className="text-red-500">*</span>}
                </label>
                <SearchSelection
                  mode="multiple"
                  variant="dropdown"
                  value={studentIds}
                  onChange={(val) => {
                    setStudentIds(Array.isArray(val) ? val.map(Number) : []);
                  }}
                  options={studentOptions}
                  onSearch={handleStudentSearch}
                  placeholder="ابحث بالاسم أو القسم واختر التلاميذ..."
                  searchPlaceholder="ابحث باسم التلميذ أو القسم..."
                  clearable
                  emptyText="لا توجد نتائج"
                  noResultsText="لا توجد نتائج مطابقة"
                />
              </div>
            )}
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
              {isEditMode ? 'حفظ الأعضاء' : 'إنشاء الفوج'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
