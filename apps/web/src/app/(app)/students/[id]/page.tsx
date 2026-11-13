'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { type ClassRow, type StudentDetail, type UpdateStudentInput } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export default function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const studentId = Number(resolvedParams.id);

  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [classesList, setClassesList] = useState<ClassRow[]>([]);

  // Feedback messages
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Sensitive data form state
  const [specialNeeds, setSpecialNeeds] = useState('');
  const [healthNotes, setHealthNotes] = useState('');
  const [isOrphan, setIsOrphan] = useState<boolean | null>(null);
  const [savingSensitive, setSavingSensitive] = useState(false);

  // Change class modal
  const [changeClassModalOpen, setChangeClassModalOpen] = useState(false);
  const [targetClassId, setTargetClassId] = useState<number | ''>('');
  const [changingClass, setChangingClass] = useState(false);

  // Remove modal
  const [removeModalOpen, setRemoveModalOpen] = useState(false);
  const [removeKind, setRemoveKind] = useState<'TRANSFERRED' | 'REMOVED'>('TRANSFERRED');
  const [leftOn, setLeftOn] = useState(new Date().toISOString().slice(0, 10));
  const [removing, setRemoving] = useState(false);

  // Restore action
  const [restoring, setRestoring] = useState(false);

  // Load student & classes
  const loadData = () => {
    setLoading(true);
    Promise.all([
      apiFetch<StudentDetail>(`/students/${studentId}`),
      apiFetch<ClassRow[]>('/classes').catch(() => []),
    ])
      .then(([stdData, clsData]) => {
        setStudent(stdData);
        setClassesList(clsData);
        setSpecialNeeds(stdData.specialNeeds || '');
        setHealthNotes(stdData.healthNotes || '');
        setIsOrphan(stdData.isOrphan);
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل بيانات التلميذ',
        });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [studentId]);

  // Save sensitive data
  const handleSaveSensitive = async () => {
    setSavingSensitive(true);
    setMsg(null);
    try {
      const payload: UpdateStudentInput = {
        specialNeeds: specialNeeds.trim() || null,
        healthNotes: healthNotes.trim() || null,
        isOrphan,
      };
      const updated = await apiFetch<StudentDetail>(`/students/${studentId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setStudent(updated);
      setMsg({ type: 'ok', text: 'تم حفظ البيانات الحساسة بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ البيانات الحساسة.',
      });
    } finally {
      setSavingSensitive(false);
    }
  };

  // Change class
  const handleChangeClass = async () => {
    if (!targetClassId) return;
    setChangingClass(true);
    setMsg(null);
    try {
      await apiFetch(`/students/${studentId}/change-class`, {
        method: 'POST',
        body: JSON.stringify({ classId: Number(targetClassId) }),
      });
      setChangeClassModalOpen(false);
      setMsg({ type: 'ok', text: 'تم تغيير القسم بنجاح.' });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تغيير القسم.',
      });
    } finally {
      setChangingClass(false);
    }
  };

  // Remove student
  const handleRemove = async () => {
    setRemoving(true);
    setMsg(null);
    try {
      await apiFetch(`/students/${studentId}/remove`, {
        method: 'POST',
        body: JSON.stringify({ kind: removeKind, leftOn }),
      });
      setRemoveModalOpen(false);
      setMsg({
        type: 'ok',
        text: removeKind === 'TRANSFERRED' ? 'تم تسجيل تحويل التلميذ.' : 'تم شطب التلميذ.',
      });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تحديث حالة التلميذ.',
      });
    } finally {
      setRemoving(false);
    }
  };

  // Restore student
  const handleRestore = async () => {
    setRestoring(true);
    setMsg(null);
    try {
      await apiFetch(`/students/${studentId}/restore`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setMsg({ type: 'ok', text: 'تم إعادة إدماج التلميذ بنجاح.' });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إعادة الإدماج.',
      });
    } finally {
      setRestoring(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-gray-500 text-sm">جاري تحميل بيانات التلميذ...</div>
    );
  }

  if (!student) {
    return (
      <div className="py-12 text-center space-y-4">
        <p className="text-gray-500">التلميذ غير موجود أو لا تملك صلاحية الوصول إليه.</p>
        <Link href="/students" className="text-emerald-600 hover:underline text-sm">
          ← العودة لقائمة التلاميذ
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top breadcrumb & back */}
      <div className="flex items-center justify-between">
        <Link
          href="/students"
          className="text-sm font-medium text-gray-500 hover:text-gray-800 transition flex items-center gap-1"
        >
          <span>→</span> العودة لقائمة التلاميذ
        </Link>
      </div>

      {/* Alert banner */}
      {msg && (
        <div
          className={`p-4 rounded-xl text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* Main Identity Card */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">{student.fullName}</h1>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  student.status === 'ACTIVE'
                    ? 'bg-emerald-100 text-emerald-800'
                    : student.status === 'TRANSFERRED'
                      ? 'bg-purple-100 text-purple-800'
                      : 'bg-rose-100 text-rose-800'
                }`}
              >
                {student.status === 'ACTIVE'
                  ? 'نشط'
                  : student.status === 'TRANSFERRED'
                    ? 'محول'
                    : 'مشطوب'}
              </span>
            </div>
            <p className="text-sm text-gray-500">
              رقم التعريف الوطني:{' '}
              <span className="font-mono text-gray-700">{student.matricule || 'غير محدد'}</span>
            </p>
          </div>

          {/* Quick actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setTargetClassId(student.classId || '');
                setChangeClassModalOpen(true);
              }}
              className="px-3.5 py-2 border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-medium transition"
            >
              تغيير القسم
            </button>

            {student.status === 'ACTIVE' ? (
              <button
                onClick={() => setRemoveModalOpen(true)}
                className="px-3.5 py-2 border border-rose-200 text-rose-700 hover:bg-rose-50 rounded-lg text-xs font-medium transition"
              >
                شطب / تحويل
              </button>
            ) : (
              <button
                disabled={restoring}
                onClick={handleRestore}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-medium transition disabled:opacity-50"
              >
                {restoring ? 'جاري الإدماج...' : 'إعادة إدماج (تنشيط)'}
              </button>
            )}
          </div>
        </div>

        {/* Identity Details Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-6">
          <div>
            <div className="text-xs text-gray-400 font-medium">القسم الحالي</div>
            <div className="text-base font-bold text-gray-800 mt-0.5">
              {student.classCode || 'غير مسجل بقسم'}
            </div>
          </div>
          <div>
            <div className="text-xs text-gray-400 font-medium">تاريخ الميلاد</div>
            <div className="text-base font-bold text-gray-800 mt-0.5">{student.birthDate}</div>
          </div>
          <div>
            <div className="text-xs text-gray-400 font-medium">الجنس</div>
            <div className="text-base font-bold text-gray-800 mt-0.5">
              {student.sex === 'M' ? 'ذكر' : 'أنثى'}
            </div>
          </div>
          <div>
            <div className="text-xs text-gray-400 font-medium">صفة التلميذ (هذا العام)</div>
            <div className="text-base font-bold text-gray-800 mt-0.5">
              {student.repeating ? 'معيد' : 'جديد'}
            </div>
          </div>
        </div>

        {student.leftOn && (
          <div className="mt-4 p-3 bg-amber-50 rounded-lg text-xs text-amber-800 border border-amber-200">
            تاريخ المغادرة / التحويل: <span className="font-semibold">{student.leftOn}</span>
          </div>
        )}
      </div>

      {/* Enrollments History */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-gray-900">المسار الدراسي والتسجيلات</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-gray-50 text-gray-700 border-b">
              <tr>
                <th className="px-4 py-2.5">السنة الدراسية</th>
                <th className="px-4 py-2.5">القسم</th>
                <th className="px-4 py-2.5">الصفة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {student.enrollments.map((enr) => (
                <tr key={enr.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{enr.yearName}</td>
                  <td className="px-4 py-3 font-semibold text-emerald-700">{enr.classCode}</td>
                  <td className="px-4 py-3 text-gray-600">{enr.repeating ? 'معيد' : 'جديد'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sensitive Personal Data */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-5">
        <div className="border-b pb-3">
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <span>🔒</span> البيانات الاجتماعية والصحية (حساسة)
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            هذه البيانات محمية ومتاحة للمستشار فقط، وتخضع لسياسات حفظ البيانات وحذفها عند انتهاء
            الآجال القانونية.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              الاحتياجات التربوية الخاصة / الإعاقة
            </label>
            <textarea
              rows={2}
              value={specialNeeds}
              onChange={(e) => setSpecialNeeds(e.target.value)}
              placeholder="اكتب تفاصيل الاحتياجات الخاصة أو الإعاقة إن وجدت..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              الملاحظات الصحية / الأمراض المزمنة
            </label>
            <textarea
              rows={2}
              value={healthNotes}
              onChange={(e) => setHealthNotes(e.target.value)}
              placeholder="اكتب الملاحظات الصحية أو الحساسية..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-6">
            <span className="text-xs font-semibold text-gray-700">اليتيم:</span>
            <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input
                type="radio"
                name="isOrphan"
                checked={isOrphan === true}
                onChange={() => setIsOrphan(true)}
                className="text-emerald-600 focus:ring-emerald-500"
              />
              نعم
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input
                type="radio"
                name="isOrphan"
                checked={isOrphan === false}
                onChange={() => setIsOrphan(false)}
                className="text-emerald-600 focus:ring-emerald-500"
              />
              لا
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input
                type="radio"
                name="isOrphan"
                checked={isOrphan === null}
                onChange={() => setIsOrphan(null)}
                className="text-emerald-600 focus:ring-emerald-500"
              />
              غير محدد
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button
              disabled={savingSensitive}
              onClick={handleSaveSensitive}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition"
            >
              {savingSensitive ? 'جاري الحفظ...' : 'حفظ البيانات الحساسة'}
            </button>
          </div>
        </div>
      </div>

      {/* Change Class Modal */}
      {changeClassModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 space-y-4 text-right">
            <h3 className="text-base font-bold text-gray-900">تغيير قسم التلميذ</h3>
            <p className="text-xs text-gray-600">
              اختر القسم الجديد للسنة الدراسية الحالية. سيبقى سجل السنوات السابقة محفوظًا دون تغيير.
            </p>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">القسم الجديد</label>
              <select
                value={targetClassId}
                onChange={(e) => setTargetClassId(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                <option value="">اختر القسم...</option>
                {classesList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <button
                onClick={() => setChangeClassModalOpen(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                إلغاء
              </button>
              <button
                disabled={!targetClassId || changingClass}
                onClick={handleChangeClass}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-medium"
              >
                {changingClass ? 'جاري التغيير...' : 'تأكيد التغيير'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove Modal */}
      {removeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 space-y-4 text-right">
            <h3 className="text-base font-bold text-rose-900">شطب أو تحويل التلميذ</h3>
            <p className="text-xs text-gray-600">
              سيتم الاحتفاظ ببيانات التلميذ ومساره الدراسي في الأرشيف دون حذفه.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  نوع العملية
                </label>
                <select
                  value={removeKind}
                  onChange={(e) => setRemoveKind(e.target.value as 'TRANSFERRED' | 'REMOVED')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="TRANSFERRED">تحويل إلى مؤسسة أخرى</option>
                  <option value="REMOVED">شطب (مغادرة / انقطاع عن الدراسة)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  تاريخ المغادرة / التحويل
                </label>
                <input
                  type="date"
                  value={leftOn}
                  onChange={(e) => setLeftOn(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <button
                onClick={() => setRemoveModalOpen(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                إلغاء
              </button>
              <button
                disabled={removing}
                onClick={handleRemove}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-xs font-medium"
              >
                {removing ? 'جاري التنفيذ...' : 'تأكيد العملية'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
