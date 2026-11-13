'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { type ClassRow } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export default function ClassesPage() {
  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Archive modal
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [classToArchive, setClassToArchive] = useState<ClassRow | null>(null);
  const [targetClassId, setTargetClassId] = useState<number | ''>('');
  const [archiving, setArchiving] = useState(false);

  const loadClasses = () => {
    setLoading(true);
    apiFetch<ClassRow[]>('/api/classes')
      .then((data) => setClassesList(data))
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل قائمة الأقسام',
        });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadClasses();
  }, []);

  const handleArchive = async () => {
    if (!classToArchive) return;
    setArchiving(true);
    setMsg(null);
    try {
      await apiFetch(`/api/classes/${classToArchive.id}/archive`, {
        method: 'POST',
        body: JSON.stringify({
          moveStudentsTo: targetClassId ? Number(targetClassId) : null,
        }),
      });
      setArchiveModalOpen(false);
      setClassToArchive(null);
      setTargetClassId('');
      setMsg({ type: 'ok', text: 'تمت أرشفة القسم بنجاح.' });
      loadClasses();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل أرشفة القسم.',
      });
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">الأقسام التربوية</h1>
          <p className="text-sm text-gray-500 mt-1">
            إدارة الأفواج التربوية وفترات الراحة الأسبوعية وتعيين الأساتذة والمسؤولين.
          </p>
        </div>
        <div>
          <Link
            href="/professors"
            className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 bg-white hover:bg-gray-50 transition"
          >
            الأساتذة والمواد
          </Link>
        </div>
      </div>

      {msg && (
        <div
          className={`p-4 rounded-xl text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)} className="font-bold">×</button>
        </div>
      )}

      {/* Classes list */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-12 text-center text-gray-500 text-sm">جاري تحميل الأقسام...</div>
        ) : classesList.length === 0 ? (
          <div className="py-12 text-center text-gray-500 text-sm space-y-2">
            <p>لا توجد أقسام مسجلة لهذا الموسم.</p>
            <p className="text-xs text-gray-400">
              يتم إنشاء الأقسام تلقائيًا عند استيراد قائمة التلاميذ.
            </p>
            <Link
              href="/students"
              className="inline-block mt-2 text-xs font-semibold text-emerald-600 hover:underline"
            >
              الانتقال إلى صفحة التلاميذ لاستيراد ملف الرقمنة ←
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-gray-50 text-gray-700 font-medium border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3">رمز القسم</th>
                  <th className="px-4 py-3">المستوى</th>
                  <th className="px-4 py-3">الشعبة</th>
                  <th className="px-4 py-3 text-center">التعداد الإجمالي</th>
                  <th className="px-4 py-3 text-center">ذكور</th>
                  <th className="px-4 py-3 text-center">إناث</th>
                  <th className="px-4 py-3 text-center">معيدين</th>
                  <th className="px-4 py-3 text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {classesList.map((cls) => (
                  <tr key={cls.id} className="hover:bg-gray-50 transition">
                    <td className="px-4 py-3.5 font-bold text-gray-900">
                      <Link href={`/classes/${cls.id}`} className="hover:text-emerald-600">
                        {cls.code}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-gray-600">{cls.level}</td>
                    <td className="px-4 py-3.5 text-gray-600">{cls.stream || '—'}</td>
                    <td className="px-4 py-3.5 text-center font-bold text-gray-900">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-gray-100 text-xs">
                        {cls.headcount}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center text-blue-700 text-xs font-semibold">
                      {cls.boys}
                    </td>
                    <td className="px-4 py-3.5 text-center text-pink-700 text-xs font-semibold">
                      {cls.girls}
                    </td>
                    <td className="px-4 py-3.5 text-center text-amber-700 text-xs font-semibold">
                      {cls.repeaters}
                    </td>
                    <td className="px-4 py-3.5 text-left space-x-2 space-x-reverse">
                      <Link
                        href={`/classes/${cls.id}`}
                        className="text-xs text-emerald-600 hover:text-emerald-800 font-medium"
                      >
                        تفاصيل وفترات الراحة
                      </Link>
                      <span className="text-gray-300">|</span>
                      <Link
                        href={`/students?classId=${cls.id}`}
                        className="text-xs text-gray-600 hover:text-gray-800 font-medium"
                      >
                        قائمة التلاميذ
                      </Link>
                      <span className="text-gray-300">|</span>
                      <button
                        onClick={() => {
                          setClassToArchive(cls);
                          setTargetClassId('');
                          setArchiveModalOpen(true);
                        }}
                        className="text-xs text-rose-600 hover:text-rose-800 font-medium"
                      >
                        أرشفة
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Archive Modal */}
      {archiveModalOpen && classToArchive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 space-y-4 text-right">
            <h3 className="text-base font-bold text-rose-900">
              أرشفة القسم {classToArchive.code}
            </h3>

            {classToArchive.headcount > 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-amber-800 bg-amber-50 p-3 rounded-lg border border-amber-200">
                  يضم هذا القسم حاليًا <strong>{classToArchive.headcount}</strong> تلميذ نشط. يجب نقلهم
                  إلى قسم بديل قبل تأكيد الأرشفة.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    نقل التلاميذ إلى قسم بديل
                  </label>
                  <select
                    value={targetClassId}
                    onChange={(e) => setTargetClassId(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    <option value="">اختر القسم المستهدف...</option>
                    {classesList
                      .filter((c) => c.id !== classToArchive.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            ) : (
              <p className="text-xs text-gray-600">
                هل أنت متأكد من رغبتك في أرشفة هذا القسم؟ لن يظهر في القوائم النشطة بعد الآن.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t">
              <button
                onClick={() => setArchiveModalOpen(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                إلغاء
              </button>
              <button
                disabled={
                  (classToArchive.headcount > 0 && !targetClassId) || archiving
                }
                onClick={handleArchive}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-xs font-medium"
              >
                {archiving ? 'جاري الأرشفة...' : 'تأكيد الأرشفة'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
