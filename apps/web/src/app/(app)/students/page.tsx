'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  type ClassRow,
  type ImportReport,
  type StudentRow,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export default function StudentsPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  // Filters
  const [q, setQ] = useState('');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ACTIVE');
  const [page, setPage] = useState(1);
  const limit = 25;

  // Classes list for filter
  const [classesList, setClassesList] = useState<ClassRow[]>([]);

  // Import modal state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [checkReport, setCheckReport] = useState<ImportReport | null>(null);
  const [committing, setCommitting] = useState(false);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // Load classes
  useEffect(() => {
    apiFetch<ClassRow[]>('/api/classes')
      .then((data) => setClassesList(data))
      .catch(() => {});
  }, []);

  // Load students
  const loadStudents = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (selectedClassId) params.set('classId', selectedClassId);
    if (statusFilter && statusFilter !== 'ALL') params.set('status', statusFilter);
    params.set('page', String(page));
    params.set('limit', String(limit));

    apiFetch<{ items: StudentRow[]; total: number }>(`/api/students?${params.toString()}`)
      .then((res) => {
        setStudents(res.items);
        setTotal(res.total);
      })
      .catch(() => {
        setStudents([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, [q, selectedClassId, statusFilter, page]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // Handle file select and check
  const handleCheckFile = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setImportError(null);
    setCheckReport(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      // 1. Upload file
      const uploaded = await apiFetch<{ id: number }>('/api/files?kind=SPREADSHEET', {
        method: 'POST',
        body: formData,
      });

      // 2. Check import
      const report = await apiFetch<ImportReport>('/api/imports/STUDENTS/check', {
        method: 'POST',
        body: JSON.stringify({ fileId: uploaded.id }),
      });

      setCheckReport(report);
    } catch (err: unknown) {
      setImportError(
        err instanceof Error ? err.message : 'فشل فحص الملف. تأكد من صحة التنسيق.',
      );
    } finally {
      setUploading(false);
    }
  };

  // Commit import
  const handleCommit = async () => {
    if (!checkReport) return;
    setCommitting(true);
    setImportError(null);

    try {
      const res = await apiFetch<{ committed: number }>('/api/imports/STUDENTS/commit', {
        method: 'POST',
        body: JSON.stringify({ fileId: checkReport.fileId }),
      });

      setImportSuccessMsg(`تم استيراد ${res.committed} تلميذ بنجاح.`);
      setCheckReport(null);
      setSelectedFile(null);
      loadStudents();
      // Reload classes
      apiFetch<ClassRow[]>('/api/classes').then(setClassesList).catch(() => {});
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'فشل حفظ الاستيراد.');
    } finally {
      setCommitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">قائمة التلاميذ</h1>
          <p className="text-sm text-gray-500 mt-1">
            إدارة وتتبع تلاميذ المؤسسة واستيراد القوائم من منصة الرقمنة.
          </p>
        </div>

        <button
          onClick={() => {
            setImportModalOpen(true);
            setImportSuccessMsg(null);
            setImportError(null);
            setCheckReport(null);
            setSelectedFile(null);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition shadow-sm"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          استيراد التلاميذ
        </button>
      </div>

      {/* Success banner if any */}
      {importSuccessMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-sm flex items-center justify-between">
          <span>{importSuccessMsg}</span>
          <button onClick={() => setImportSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-800 font-bold">×</button>
        </div>
      )}

      {/* Filters bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center gap-4">
        <div className="flex-1 relative">
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="بحث بالاسم أو رقم التعريف..."
            className="w-full pl-4 pr-10 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          />
          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-gray-400">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Class select */}
        <select
          value={selectedClassId}
          onChange={(e) => {
            setSelectedClassId(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
        >
          <option value="">جميع الأقسام</option>
          {classesList.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} ({c.headcount} تلميذ)
            </option>
          ))}
        </select>

        {/* Status filter chips */}
        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
          {(
            [
              { id: 'ACTIVE', label: 'نشط' },
              { id: 'TRANSFERRED', label: 'محول' },
              { id: 'REMOVED', label: 'مشطوب' },
              { id: 'ALL', label: 'الكل' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              onClick={() => {
                setStatusFilter(s.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition ${
                statusFilter === s.id
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-12 text-center text-gray-500 text-sm">جاري تحميل البيانات...</div>
        ) : students.length === 0 ? (
          <div className="py-12 text-center text-gray-500 text-sm">
            لا يوجد تلاميذ مطابقين لمعايير البحث.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-gray-50 text-gray-700 font-medium border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3">رقم التعريف</th>
                  <th className="px-4 py-3">اللقب والاسم</th>
                  <th className="px-4 py-3">تاريخ الميلاد</th>
                  <th className="px-4 py-3">الجنس</th>
                  <th className="px-4 py-3">القسم</th>
                  <th className="px-4 py-3">الصفة</th>
                  <th className="px-4 py-3">الحالة</th>
                  <th className="px-4 py-3">تفاصيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {students.map((std) => (
                  <tr key={std.id} className="hover:bg-gray-50 transition">
                    <td className="px-4 py-3 text-gray-500 font-mono text-xs">
                      {std.matricule || '—'}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      <Link href={`/students/${std.id}`} className="hover:text-emerald-600 transition">
                        {std.fullName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{std.birthDate}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${
                          std.sex === 'M' ? 'bg-blue-50 text-blue-700' : 'bg-pink-50 text-pink-700'
                        }`}
                      >
                        {std.sex === 'M' ? 'ذكر' : 'أنثى'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-gray-800">
                      {std.classCode || '—'}
                    </td>
                    <td className="px-4 py-3">
                      {std.repeating ? (
                        <span className="inline-block px-2 py-0.5 rounded text-xs bg-amber-50 text-amber-700 font-medium">
                          معيد
                        </span>
                      ) : (
                        <span className="text-gray-400 text-xs">جديد</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                          std.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700'
                            : std.status === 'TRANSFERRED'
                            ? 'bg-purple-50 text-purple-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {std.status === 'ACTIVE'
                          ? 'نشط'
                          : std.status === 'TRANSFERRED'
                          ? 'محول'
                          : 'مشطوب'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/students/${std.id}`}
                        className="text-xs text-emerald-600 hover:text-emerald-800 font-medium"
                      >
                        عرض الملف ←
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {total > limit && (
          <div className="p-4 border-t border-gray-200 flex items-center justify-between text-xs text-gray-600">
            <span>
              عرض {students.length} من إجمالي {total} تلميذ
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50"
              >
                السابق
              </button>
              <button
                disabled={page * limit >= total}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50"
              >
                التالي
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Import Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-gray-100 max-h-[90vh] overflow-y-auto space-y-5 text-right">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-bold text-gray-900">استيراد قائمة التلاميذ</h2>
              <button
                onClick={() => setImportModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
              >
                ×
              </button>
            </div>

            <p className="text-sm text-gray-600">
              قم برفع ملف Excel (.xlsx) المستخرج من الأرضية الرقمية لوزارة التربية الوطنية.
            </p>

            {importError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-sm">
                {importError}
              </div>
            )}

            {!checkReport ? (
              <div className="space-y-4">
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-emerald-500 transition">
                  <input
                    type="file"
                    accept=".xlsx"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
                  />
                  {selectedFile && (
                    <p className="text-xs text-gray-500 mt-2">
                      الملف المختار: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                    </p>
                  )}
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    onClick={() => setImportModalOpen(false)}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    إلغاء
                  </button>
                  <button
                    disabled={!selectedFile || uploading}
                    onClick={handleCheckFile}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition"
                  >
                    {uploading ? 'جاري الفحص...' : 'فحص الملف'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="bg-gray-50 p-3 rounded-lg border text-center">
                    <div className="text-xs text-gray-500">إجمالي الصفوف</div>
                    <div className="text-lg font-bold text-gray-900">{checkReport.totalRows}</div>
                  </div>
                  <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-100 text-center">
                    <div className="text-xs text-emerald-700">الصفوف الصالحة</div>
                    <div className="text-lg font-bold text-emerald-800">{checkReport.validRows}</div>
                  </div>
                  <div className="bg-amber-50 p-3 rounded-lg border border-amber-100 text-center">
                    <div className="text-xs text-amber-700">التنبيهات والملاحظات</div>
                    <div className="text-lg font-bold text-amber-800">{checkReport.issues.length}</div>
                  </div>
                </div>

                {/* Missing classes warning */}
                {checkReport.issues.filter((i) => i.code === 'CLASS_MISSING').length > 0 && (
                  <div className="p-3 bg-blue-50 border border-blue-200 text-blue-900 rounded-lg text-xs space-y-1">
                    <div className="font-bold flex items-center gap-1">
                      <span>ℹ️</span> أقسام جديدة سيتم إنشاؤها تلقائيًا:
                    </div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {checkReport.issues
                        .filter((i) => i.code === 'CLASS_MISSING')
                        .map((i, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 bg-blue-100 border border-blue-300 rounded text-blue-800 font-semibold"
                          >
                            {i.value}
                          </span>
                        ))}
                    </div>
                  </div>
                )}

                {/* Fatal issues list */}
                {checkReport.issues.filter((i) => i.code !== 'CLASS_MISSING').length > 0 && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-900 rounded-lg text-xs space-y-1">
                    <div className="font-bold">أخطاء في البيانات تمنع الاستيراد:</div>
                    <ul className="list-disc list-inside space-y-0.5 max-h-32 overflow-y-auto">
                      {checkReport.issues
                        .filter((i) => i.code !== 'CLASS_MISSING')
                        .map((i, idx) => (
                          <li key={idx}>
                            صف {i.row}: {i.column ? `عمود ${i.column} - ` : ''}
                            {i.code} {i.value ? `(${i.value})` : ''}
                          </li>
                        ))}
                    </ul>
                  </div>
                )}

                <div className="flex justify-between items-center pt-3 border-t">
                  <button
                    onClick={() => {
                      setCheckReport(null);
                      setSelectedFile(null);
                    }}
                    className="text-xs text-gray-500 hover:text-gray-700"
                  >
                    ← اختيار ملف آخر
                  </button>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setImportModalOpen(false)}
                      className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      إلغاء
                    </button>
                    <button
                      disabled={!checkReport.canCommit || committing}
                      onClick={handleCommit}
                      className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition"
                    >
                      {committing ? 'جاري الحفظ...' : 'تأكيد واستيراد'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
