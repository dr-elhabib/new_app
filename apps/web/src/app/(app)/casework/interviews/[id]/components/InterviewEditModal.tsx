'use client';

import React, { useState } from 'react';
import { User, Users, Search, ChevronDown, X, Loader2 } from 'lucide-react';
import { SearchSelection, type SearchSelectionOption } from '@/components/ui/form/search-selection';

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

export interface InterviewEditModalProps {
  open: boolean;
  onClose: () => void;
  formattedNumber?: string;
  kind: 'INDIVIDUAL' | 'GROUP';
  setKind: (kind: 'INDIVIDUAL' | 'GROUP') => void;
  withParent: boolean;
  setWithParent: (val: boolean) => void;
  studentId: number | null;
  setStudentId: (id: number | null) => void;
  selectedStudent: StudentOption | null;
  setSelectedStudent: (student: StudentOption | null) => void;
  groupId: number | '' | null;
  setGroupId: (id: number | '') => void;
  selectedClassId: number | null;
  setSelectedClassId: (id: number | null) => void;
  selectedGroupTitle: string;
  setSelectedGroupTitle: (title: string) => void;
  studentsList: StudentOption[];
  availableGroupsAndClasses: GroupClassOption[];
  scheduledDate: string;
  setScheduledDate: (val: string) => void;
  scheduledTime: string;
  setScheduledTime: (val: string) => void;
  selectedCategory: string;
  setSelectedCategory: (val: string) => void;
  selectedDiagnosisIds: number[];
  setSelectedDiagnosisIds: (ids: number[]) => void;
  diagnosisCategoryOptions: SearchSelectionOption[];
  manifestationOptions: SearchSelectionOption[];
  notes: string;
  setNotes: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  submitting: boolean;
}

const getInitials = (name: string, isGroup: boolean) => {
  if (isGroup) return 'ف.ج';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]?.slice(0, 2) || '';
  return `${parts[0]?.[0] || ''}.${parts[parts.length - 1]?.[0] || ''}`;
};

export function InterviewEditModal({
  open,
  onClose,
  formattedNumber,
  kind,
  setKind,
  withParent,
  setWithParent,
  studentId,
  setStudentId,
  selectedStudent,
  setSelectedStudent,
  setGroupId,
  setSelectedClassId,
  selectedGroupTitle,
  setSelectedGroupTitle,
  studentsList,
  availableGroupsAndClasses,
  scheduledDate,
  setScheduledDate,
  scheduledTime,
  setScheduledTime,
  selectedCategory,
  setSelectedCategory,
  selectedDiagnosisIds,
  setSelectedDiagnosisIds,
  diagnosisCategoryOptions,
  manifestationOptions,
  notes,
  setNotes,
  onSubmit,
  submitting,
}: InterviewEditModalProps) {
  const [studentDropdownOpen, setStudentDropdownOpen] = useState(false);
  const [groupDropdownOpen, setGroupDropdownOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [groupSearch, setGroupSearch] = useState('');

  if (!open) return null;

  const filteredStudents = studentsList.filter((st) => {
    if (!studentSearch.trim()) return true;
    const q = studentSearch.trim().toLowerCase();
    return (
      st.fullName.toLowerCase().includes(q) ||
      (st.classCode && st.classCode.toLowerCase().includes(q))
    );
  });

  const filteredGroups = availableGroupsAndClasses.filter((item) => {
    if (!groupSearch.trim()) return true;
    const q = groupSearch.trim().toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.badge.toLowerCase().includes(q)
    );
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs"
      onClick={() => {
        setStudentDropdownOpen(false);
        setGroupDropdownOpen(false);
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-start"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-slate-900">تعديل بيانات المقابلة</h2>
              {formattedNumber && (
                <span className="rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 font-mono text-xs font-bold text-[#1D4ED8]">
                  {formattedNumber}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              تعديل تفاصيل وبرمجة المقابلة الإرشادية والطرف المستفيد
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

        <form onSubmit={onSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-5">
            {/* 1. نوع المقابلة */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-800">
                نوع المقابلة <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-3.5">
                {/* فردية */}
                <div
                  onClick={() => setKind('INDIVIDUAL')}
                  className={`cursor-pointer rounded-2xl border p-3.5 transition-colors flex items-center justify-between ${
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
                </div>

                {/* جماعية */}
                <div
                  onClick={() => setKind('GROUP')}
                  className={`cursor-pointer rounded-2xl border p-3.5 transition-colors flex items-center justify-between ${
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
                </div>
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

                  {/* Student Searchable Dropdown */}
                  <div className="relative">
                    <div
                      onClick={() => {
                        setStudentDropdownOpen(!studentDropdownOpen);
                        setGroupDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between rounded-xl border bg-white px-3.5 py-2 text-xs transition-colors cursor-pointer shadow-xs ${
                        studentDropdownOpen ? 'border-slate-800 ring-1 ring-slate-800' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {selectedStudent ? (
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="size-6 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                            {getInitials(selectedStudent.fullName, false)}
                          </span>
                          <span className="font-bold text-slate-900 truncate">
                            {selectedStudent.fullName}
                          </span>
                          {selectedStudent.classCode && (
                            <span className="rounded bg-slate-100 text-slate-600 px-2 py-0.5 font-mono text-[10px]">
                              {selectedStudent.classCode}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 flex-1 text-slate-400">
                          <Search className="size-3.5 text-slate-400 shrink-0" />
                          <span>ابحث بالاسم أو القسم أو اختر من القائمة...</span>
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 shrink-0 mr-2">
                        {selectedStudent && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedStudent(null);
                              setStudentId(null);
                              setStudentSearch('');
                            }}
                            className="text-slate-400 hover:text-slate-700 text-xs p-0.5 rounded cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                        <ChevronDown className="size-3.5 text-slate-400" />
                      </div>
                    </div>

                    {/* Dropdown Menu */}
                    {studentDropdownOpen && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute top-full right-0 left-0 mt-1 z-40 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden text-start"
                      >
                        <div className="p-2 border-b border-slate-100 bg-slate-50/50">
                          <div className="relative">
                            <Search className="absolute right-3 top-2.5 size-3.5 text-slate-400 pointer-events-none" />
                            <input
                              type="text"
                              autoFocus
                              value={studentSearch}
                              onChange={(e) => setStudentSearch(e.target.value)}
                              placeholder="ابحث بالاسم أو القسم..."
                              className="w-full rounded-lg border border-slate-200 bg-white pr-8 pl-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400"
                            />
                          </div>
                        </div>

                        <div className="max-h-56 overflow-y-auto p-1 divide-y divide-slate-50">
                          {filteredStudents.length === 0 ? (
                            <div className="py-6 text-center text-xs text-slate-400">
                              لا توجد نتائج مطابقة
                            </div>
                          ) : (
                            filteredStudents.map((st) => (
                              <div
                                key={st.id}
                                onClick={() => {
                                  setSelectedStudent(st);
                                  setStudentId(st.id);
                                  setStudentDropdownOpen(false);
                                }}
                                className={`p-2 rounded-lg flex items-center justify-between hover:bg-slate-50 cursor-pointer transition-colors ${
                                  studentId === st.id ? 'bg-blue-50/40' : ''
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="size-7 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
                                    {getInitials(st.fullName, false)}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-slate-800 truncate">
                                      {st.fullName}
                                    </div>
                                    <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                                      {st.classCode ? `قسم ${st.classCode}` : 'متمدرس'}
                                    </div>
                                  </div>
                                </div>

                                {st.classCode && (
                                  <span className="rounded bg-slate-100 text-slate-600 px-2 py-0.5 font-mono text-[10px] shrink-0">
                                    {st.classCode}
                                  </span>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    الفوج أو القسم المعني <span className="text-red-500">*</span>
                  </label>

                  {/* Group / Class Searchable Dropdown */}
                  <div className="relative">
                    <div
                      onClick={() => {
                        setGroupDropdownOpen(!groupDropdownOpen);
                        setStudentDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between rounded-xl border bg-white px-3.5 py-2 text-xs transition-colors cursor-pointer shadow-xs ${
                        groupDropdownOpen ? 'border-slate-800 ring-1 ring-slate-800' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {selectedGroupTitle ? (
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="size-6 rounded-full bg-purple-50 border border-purple-100 text-purple-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                            ف.ج
                          </span>
                          <span className="font-bold text-slate-900 truncate">
                            {selectedGroupTitle}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 flex-1 text-slate-400">
                          <Search className="size-3.5 text-slate-400 shrink-0" />
                          <span>ابحث عن فوج أو قسم تربوي...</span>
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 shrink-0 mr-2">
                        {selectedGroupTitle && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedGroupTitle('');
                              setGroupId('');
                              setSelectedClassId(null);
                              setGroupSearch('');
                            }}
                            className="text-slate-400 hover:text-slate-700 text-xs p-0.5 rounded cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                        <ChevronDown className="size-3.5 text-slate-400" />
                      </div>
                    </div>

                    {/* Dropdown Menu */}
                    {groupDropdownOpen && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute top-full right-0 left-0 mt-1 z-40 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden text-start"
                      >
                        <div className="p-2 border-b border-slate-100 bg-slate-50/50">
                          <div className="relative">
                            <Search className="absolute right-3 top-2.5 size-3.5 text-slate-400 pointer-events-none" />
                            <input
                              type="text"
                              autoFocus
                              value={groupSearch}
                              onChange={(e) => setGroupSearch(e.target.value)}
                              placeholder="ابحث باسم القسم أو الفوج..."
                              className="w-full rounded-lg border border-slate-200 bg-white pr-8 pl-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400"
                            />
                          </div>
                        </div>

                        <div className="max-h-56 overflow-y-auto p-1 divide-y divide-slate-50">
                          {filteredGroups.length === 0 ? (
                            <div className="py-6 text-center text-xs text-slate-400">
                              لا توجد أقسام أو أفواج مطابقة
                            </div>
                          ) : (
                            filteredGroups.map((item) => (
                              <div
                                key={item.id}
                                onClick={() => {
                                  setSelectedGroupTitle(item.title);
                                  if (item.type === 'GROUP') {
                                    setGroupId(item.rawId);
                                    setSelectedClassId(null);
                                  } else {
                                    setSelectedClassId(item.rawId);
                                    setGroupId('');
                                  }
                                  setGroupDropdownOpen(false);
                                }}
                                className="p-2 rounded-lg flex items-center justify-between hover:bg-slate-50 cursor-pointer transition-colors"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="size-7 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                                    {item.initials}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-slate-800 truncate">
                                      {item.title}
                                    </div>
                                    <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                                      {item.subtitle}
                                    </div>
                                  </div>
                                </div>

                                <span className="rounded bg-slate-100 text-slate-600 px-2 py-0.5 font-mono text-[10px] shrink-0">
                                  {item.badge}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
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
                  onChange={(vals: (string | number)[]) => {
                    const ids = Array.isArray(vals) ? vals.map(Number) : [];
                    setSelectedDiagnosisIds(ids);
                  }}
                  options={manifestationOptions}
                  placeholder={
                    selectedCategory
                      ? `اختر مظاهر التشخيص الخاصة بـ (${selectedCategory})...`
                      : 'اختر التشخيص أولاً أو ابحث في المظاهر...'
                  }
                  searchPlaceholder={
                    selectedCategory
                      ? `ابحث في مظاهر ${selectedCategory}...`
                      : 'ابحث في مظاهر التشخيص...'
                  }
                  clearable={true}
                  emptyText={
                    selectedCategory
                      ? `لا توجد مظاهر مسجلة لـ ${selectedCategory}`
                      : 'لا توجد مظاهر تشخيص متاحة'
                  }
                  noResultsText="لا توجد نتائج مطابقة للبحث"
                />
              </div>

              {/* تاريخ وتوقيت البرمجة */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  تاريخ وتوقيت البرمجة (اختياري)
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div className="relative">
                    <input
                      type="date"
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-400 shadow-xs"
                    />
                  </div>
                  <div className="relative">
                    <input
                      type="time"
                      value={scheduledTime}
                      onChange={(e) => setScheduledTime(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-400 shadow-xs"
                    />
                  </div>
                </div>
              </div>

              {/* ملاحظات أو هدف الجلسة */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">ملاحظات أو هدف الجلسة</label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="موضوع أو سبب المقابلة..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400 resize-none shadow-xs"
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 className="size-3.5 animate-spin" />}
              {submitting ? 'جاري الحفظ…' : 'حفظ التعديلات'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
