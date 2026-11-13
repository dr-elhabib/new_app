'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  type ClassRow,
  type ImportReport,
  type ProfessorRow,
  type SchoolSlot,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { SlotGrid } from '@/components/SlotGrid';

export default function ProfessorsPage() {
  const [professors, setProfessors] = useState<ProfessorRow[]>([]);
  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<string>('ALL');

  // Import modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [checkReport, setCheckReport] = useState<ImportReport | null>(null);
  const [committing, setCommitting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Free slots modal
  const [slotModalProf, setSlotModalProf] = useState<ProfessorRow | null>(null);
  const [currentSlots, setCurrentSlots] = useState<SchoolSlot[]>([]);
  const [savingSlots, setSavingSlots] = useState(false);

  // Assignment modal
  const [assignModalProf, setAssignModalProf] = useState<ProfessorRow | null>(null);
  const [selectedClassIds, setSelectedClassIds] = useState<number[]>([]);
  const [savingAssignments, setSavingAssignments] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  const loadData = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedSubject) params.set('subject', selectedSubject);
    if (activeFilter === 'ACTIVE') params.set('active', 'true');
    if (activeFilter === 'INACTIVE') params.set('active', 'false');

    Promise.all([
      apiFetch<ProfessorRow[]>(`/api/professors?${params.toString()}`),
      apiFetch<ClassRow[]>('/api/classes').catch(() => [] as ClassRow[]),
    ])
      .then(([profs, cls]) => {
        setProfessors(profs);
        setClassesList(cls);
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل بيانات الأساتذة.',
        });
      })
      .finally(() => setLoading(false));
  }, [selectedSubject, activeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Toggle coordinator
  const toggleCoordinator = async (prof: ProfessorRow) => {
    try {
      await apiFetch<ProfessorRow>(`/api/professors/${prof.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isCoordinator: !prof.isCoordinator }),
      });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تحديث صفة منسق المادة.',
      });
    }
  };

  // Toggle active status
  const toggleActive = async (prof: ProfessorRow) => {
    try {
      await apiFetch<ProfessorRow>(`/api/professors/${prof.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !prof.isActive }),
      });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تحديث الحالة النشطة للأستاذ.',
      });
    }
  };

  // Free slots handlers
  const openSlotModal = (prof: ProfessorRow) => {
    setSlotModalProf(prof);
    setCurrentSlots(prof.freeSlots ?? []);
  };

  const saveFreeSlots = async () => {
    if (!slotModalProf) return;
    setSavingSlots(true);
    try {
      await apiFetch<ProfessorRow>(`/api/professors/${slotModalProf.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ freeSlots: currentSlots }),
      });
      setSlotModalProf(null);
      setMsg({ type: 'ok', text: 'تم حفظ الساعات الشاغرة بنجاح.' });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ الساعات الشاغرة.',
      });
    } finally {
      setSavingSlots(false);
    }
  };

  // Assignment handlers
  const openAssignModal = (prof: ProfessorRow) => {
    setAssignModalProf(prof);
    setAssignError(null);
    const assignedIds = classesList
      .filter((c) => prof.classCodes.includes(c.code))
      .map((c) => c.id);
    setSelectedClassIds(assignedIds);
  };

  const saveAssignments = async () => {
    if (!assignModalProf) return;
    setSavingAssignments(true);
    setAssignError(null);
    try {
      await apiFetch(`/api/professors/${assignModalProf.id}/assignments`, {
        method: 'PUT',
        body: JSON.stringify({ classIds: selectedClassIds }),
      });
      setAssignModalProf(null);
      setMsg({ type: 'ok', text: 'تم تحديث إسناد الأقسام بنجاح.' });
      loadData();
    } catch (err: unknown) {
      const errorObj = err as { code?: string; details?: { classId?: number } };
      if (errorObj?.code === 'CONFLICT') {
        const conflictClassId = errorObj?.details?.classId;
        const cls = classesList.find((c) => c.id === conflictClassId);
        setAssignError(
          `القسم ${cls ? cls.code : conflictClassId} مسند بالفعل لأستاذ آخر في نفس المادة لهذا الموسم.`,
        );
      } else {
        setAssignError(err instanceof Error ? err.message : 'فشل تحديث إسناد الأقسام.');
      }
    } finally {
      setSavingAssignments(false);
    }
  };

  // Import flow
  const handleUploadAndCheck = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setImportError(null);
    setCheckReport(null);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const uploadRes = await apiFetch<{ id: string }>('/api/files?kind=SPREADSHEET', {
        method: 'POST',
        body: formData,
      });

      const report = await apiFetch<ImportReport>('/api/imports/PROFESSORS/check', {
        method: 'POST',
        body: JSON.stringify({ fileId: uploadRes.id }),
      });

      setCheckReport(report);
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'فشل فحص ملف الأساتذة.');
    } finally {
      setUploading(false);
    }
  };

  const handleCommit = async () => {
    if (!checkReport) return;
    setCommitting(true);
    setImportError(null);

    try {
      await apiFetch('/api/imports/PROFESSORS/commit', {
        method: 'POST',
        body: JSON.stringify({ fileId: checkReport.fileId }),
      });

      setImportModalOpen(false);
      setSelectedFile(null);
      setCheckReport(null);
      setMsg({ type: 'ok', text: 'تم استيراد قائمة الأساتذة والإسناد بنجاح.' });
      loadData();
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'فشل تأكيد الاستيراد.');
    } finally {
      setCommitting(false);
    }
  };

  // Group by subject
  const subjectsMap = new Map<string, ProfessorRow[]>();
  for (const prof of professors) {
    const list = subjectsMap.get(prof.subjectCode) ?? [];
    list.push(prof);
    subjectsMap.set(prof.subjectCode, list);
  }

  const uniqueSubjects = Array.from(subjectsMap.keys()).sort();

  return (
    <div className="space-y-6 text-right">
      {/* Title & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">الأساتذة والمواد</h1>
          <p className="text-sm text-gray-600 mt-1">
            إدارة الطاقم التربوي، منسقي المواد، الساعات الشاغرة والإسناد التربوي للموسم الحالي.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/classes"
            className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 bg-white hover:bg-gray-50 transition"
          >
            الأقسام التربوية
          </Link>
          <button
            onClick={() => {
              setImportModalOpen(true);
              setSelectedFile(null);
              setCheckReport(null);
              setImportError(null);
            }}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition shadow-sm"
          >
            استيراد قائمة الأساتذة
          </button>
        </div>
      </div>

      {/* Messages */}
      {msg && (
        <div
          className={`p-4 rounded-xl text-sm ${
            msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-wrap gap-4 items-center justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">المادة</label>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">جميع المواد</option>
              {uniqueSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">الحالة</label>
            <select
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value)}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="ALL">الكل</option>
              <option value="ACTIVE">النشطون فقط</option>
              <option value="INACTIVE">غير النشطين</option>
            </select>
          </div>
        </div>

        <div className="text-sm text-gray-500">
          إجمالي الأساتذة: <span className="font-semibold text-gray-800">{professors.length}</span>
        </div>
      </div>

      {/* Professors Grouped by Subject */}
      {loading ? (
        <div className="p-12 text-center text-gray-500">جاري تحميل قائمة الأساتذة...</div>
      ) : uniqueSubjects.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-xl border border-gray-200 text-gray-500">
          لا يوجد أساتذة مسجلين في هذا الموسم. يمكنك استيراد الأساتذة عبر ملف إكسل.
        </div>
      ) : (
        <div className="space-y-6">
          {uniqueSubjects.map((subCode) => {
            const profs = subjectsMap.get(subCode) ?? [];
            return (
              <div
                key={subCode}
                className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
              >
                <div className="bg-gray-50 px-5 py-3 border-b border-gray-200 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-gray-900 text-base">{subCode}</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 font-semibold">
                      {profs.length} أستاذ
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-sm">
                    <thead className="bg-gray-50 text-gray-500 text-xs font-medium">
                      <tr>
                        <th className="px-5 py-3 text-right">المنسق</th>
                        <th className="px-5 py-3 text-right">الاسم واللقب</th>
                        <th className="px-5 py-3 text-right">الأقسام المسندة</th>
                        <th className="px-5 py-3 text-right">الساعات الشاغرة</th>
                        <th className="px-5 py-3 text-right">الاتصال</th>
                        <th className="px-5 py-3 text-right">الحالة</th>
                        <th className="px-5 py-3 text-center">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                      {profs.map((prof) => (
                        <tr key={prof.id} className="hover:bg-gray-50/70 transition">
                          <td className="px-5 py-3 whitespace-nowrap">
                            <button
                              onClick={() => toggleCoordinator(prof)}
                              title={prof.isCoordinator ? 'منسق المادة (انقر للإلغاء)' : 'تعيين كمنسق مادة'}
                              className={`text-lg transition ${
                                prof.isCoordinator
                                  ? 'text-amber-500 hover:text-amber-600 scale-110'
                                  : 'text-gray-300 hover:text-gray-400'
                              }`}
                            >
                              ★
                            </button>
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap font-medium text-gray-900">
                            {prof.fullName}
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex flex-wrap gap-1.5 items-center">
                              {prof.classCodes.length > 0 ? (
                                prof.classCodes.map((code) => (
                                  <span
                                    key={code}
                                    className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200"
                                  >
                                    {code}
                                  </span>
                                ))
                              ) : (
                                <span className="text-gray-400 text-xs">لا يوجد أقسام مسندة</span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap text-xs text-gray-600">
                            {prof.freeSlots?.length > 0 ? (
                              <span className="text-amber-700 font-medium bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                {prof.freeSlots.length} فترة شاغرة
                              </span>
                            ) : (
                              <span className="text-gray-400">غير محددة</span>
                            )}
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap text-xs text-gray-500">
                            <div>{prof.phone || '—'}</div>
                            <div className="text-gray-400 text-[11px]">{prof.email || ''}</div>
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap">
                            <button
                              onClick={() => toggleActive(prof)}
                              className={`px-2.5 py-1 rounded-full text-xs font-semibold transition ${
                                prof.isActive
                                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                              }`}
                            >
                              {prof.isActive ? 'نشط' : 'غير نشط'}
                            </button>
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap text-center space-x-2 space-x-reverse">
                            <button
                              onClick={() => openAssignModal(prof)}
                              className="text-xs text-blue-600 hover:text-blue-800 font-medium px-2 py-1 rounded bg-blue-50 hover:bg-blue-100"
                            >
                              إسناد الأقسام
                            </button>
                            <button
                              onClick={() => openSlotModal(prof)}
                              className="text-xs text-amber-700 hover:text-amber-900 font-medium px-2 py-1 rounded bg-amber-50 hover:bg-amber-100"
                            >
                              الساعات الشاغرة
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Free Slots Modal */}
      {slotModalProf && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-4xl w-full p-6 text-right space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <h2 className="text-lg font-bold text-gray-900">
                الساعات الشاغرة للأستاذ: {slotModalProf.fullName} ({slotModalProf.subjectCode})
              </h2>
              <button
                onClick={() => setSlotModalProf(null)}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-gray-500">
              حدد الفترات التي لا يدرس فيها الأستاذ أو يكون متاحًا فيها للاستقبال والمقابلات (فترات الشغور).
            </p>

            <SlotGrid
              value={currentSlots}
              onChange={setCurrentSlots}
              activeLabel="فترة شاغرة"
              inactiveLabel="فترة تدريس"
            />

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
              <button
                type="button"
                onClick={() => setSlotModalProf(null)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={saveFreeSlots}
                disabled={savingSlots}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {savingSlots ? 'جاري الحفظ...' : 'حفظ الساعات الشاغرة'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Class Assignment Modal */}
      {assignModalProf && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 text-right space-y-4">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <h2 className="text-lg font-bold text-gray-900">
                إسناد الأقسام: {assignModalProf.fullName}
              </h2>
              <button
                onClick={() => setAssignModalProf(null)}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-gray-500">
              اختر الأقسام التي يقوم الأستاذ بتدريسها لمادة ({assignModalProf.subjectCode}) هذا الموسم.
            </p>

            {assignError && (
              <div className="p-3 rounded-lg text-xs bg-rose-50 border border-rose-200 text-rose-800">
                {assignError}
              </div>
            )}

            <div className="max-h-60 overflow-y-auto space-y-2 border border-gray-200 rounded-xl p-3 bg-gray-50">
              {classesList.length === 0 ? (
                <div className="text-xs text-gray-500 text-center py-4">
                  لا توجد أقسام مسجلة لهذا الموسم.
                </div>
              ) : (
                classesList.map((cls) => {
                  const checked = selectedClassIds.includes(cls.id);
                  return (
                    <label
                      key={cls.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 cursor-pointer text-sm"
                    >
                      <span className="font-semibold text-gray-800">{cls.code}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedClassIds([...selectedClassIds, cls.id]);
                          } else {
                            setSelectedClassIds(selectedClassIds.filter((id) => id !== cls.id));
                          }
                        }}
                        className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                      />
                    </label>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200">
              <button
                type="button"
                onClick={() => setAssignModalProf(null)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={saveAssignments}
                disabled={savingAssignments}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {savingAssignments ? 'جاري الحفظ...' : 'حفظ الإسناد'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full p-6 text-right space-y-4">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <h2 className="text-lg font-bold text-gray-900">استيراد الأساتذة والإسناد</h2>
              <button
                onClick={() => setImportModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              ارفع ملف إكسل يحتوي أعمدة: اللقب والاسم، المادة، الهاتف (اختياري)، البريد الإلكتروني (اختياري)، والأقسام (مفصولة بفواصل أو شرطات).
            </p>

            <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center space-y-2 bg-gray-50">
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
              />
              {selectedFile && (
                <div className="text-xs text-gray-500 font-medium">الملف المختار: {selectedFile.name}</div>
              )}
            </div>

            {importError && (
              <div className="p-3 rounded-lg text-xs bg-rose-50 border border-rose-200 text-rose-800">
                {importError}
              </div>
            )}

            {checkReport && (
              <div className="space-y-3 p-4 bg-gray-50 rounded-xl border border-gray-200 text-xs">
                <div className="font-semibold text-gray-800">نتيجة الفحص الأولي:</div>
                <div className="grid grid-cols-2 gap-2 text-gray-600">
                  <div>إجمالي الأسطر: {checkReport.totalRows}</div>
                  <div>الأسطر الصالحة: {checkReport.validRows}</div>
                </div>

                {checkReport.issues.length > 0 && (
                  <div className="text-rose-700 space-y-1">
                    <div className="font-semibold">تنبيهات وأخطاء ({checkReport.issues.length}):</div>
                    <ul className="list-disc list-inside max-h-32 overflow-y-auto space-y-0.5">
                      {checkReport.issues.slice(0, 5).map((iss, i) => (
                        <li key={i}>
                          سطر {iss.row}: {iss.code} ({iss.column} - {iss.value})
                        </li>
                      ))}
                      {checkReport.issues.length > 5 && (
                        <li>... و {checkReport.issues.length - 5} مشاكل أخرى</li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
              >
                إلغاء
              </button>

              {!checkReport ? (
                <button
                  type="button"
                  onClick={handleUploadAndCheck}
                  disabled={!selectedFile || uploading}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
                >
                  {uploading ? 'جاري الفحص...' : 'فحص الملف'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCommit}
                  disabled={!checkReport.canCommit || committing}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
                >
                  {committing ? 'جاري الاستيراد...' : 'تأكيد الاستيراد'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
