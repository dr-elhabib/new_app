'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { InterviewView } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export default function InterviewsListPage() {
  const [interviews, setInterviews] = useState<InterviewView[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // New interview modal
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newKind, setNewKind] = useState<'INDIVIDUAL' | 'GROUP'>('INDIVIDUAL');
  const [newScheduledAt, setNewScheduledAt] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [creating, setCreating] = useState(false);

  const loadInterviews = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter !== 'ALL') params.set('status', statusFilter);

    apiFetch<InterviewView[]>(`/api/interviews?${params.toString()}`)
      .then((data) => setInterviews(data))
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل قائمة المقابلات.',
        });
      })
      .finally(() => setLoading(false));
  }, [statusFilter]);

  useEffect(() => {
    loadInterviews();
  }, [loadInterviews]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setMsg(null);
    try {
      const created = await apiFetch<InterviewView>('/api/interviews', {
        method: 'POST',
        body: JSON.stringify({
          kind: newKind,
          scheduledAt: newScheduledAt ? new Date(newScheduledAt).toISOString() : null,
          notes: newNotes.trim() || null,
        }),
      });
      setNewModalOpen(false);
      setNewNotes('');
      setNewScheduledAt('');
      setMsg({ type: 'ok', text: `تم إنشاء المقابلة رقم ${created.number} بنجاح.` });
      loadInterviews();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إنشاء المقابلة.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleCancel = async (id: number) => {
    if (!confirm('هل أنت متأكد من رغبتك في إلغاء هذه المقابلة؟')) return;
    try {
      await apiFetch(`/api/interviews/${id}/cancel`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تم إلغاء المقابلة بنجاح.' });
      loadInterviews();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إلغاء المقابلة.',
      });
    }
  };

  const filtered = interviews.filter((item) => {
    if (!search) return true;
    const q = search.toLowerCase();
    const num = String(item.number);
    const fmt = item.formattedNumber?.toLowerCase() ?? '';
    const studentName = item.student?.fullName.toLowerCase() ?? '';
    return num.includes(q) || fmt.includes(q) || studentName.includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">سجل المقابلات وجلسات الإرشاد</h1>
          <Link href="/casework/follow-ups" className="text-sm text-emerald-700 underline">
            المتابعات
          </Link>{' '}
          <Link href="/casework/groups" className="text-sm text-emerald-700 underline">
            أفواج الإرشاد
          </Link>
          <p className="text-sm text-gray-500">
            توثيق المقابلات الفردية والجماعية وفق الترقيم السنوي التلقائي مع حماية الملاحظات السرية.
          </p>
        </div>
        <button
          onClick={() => setNewModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          <span>+ مقابلة جديدة</span>
        </button>
      </div>

      {msg && (
        <div
          className={`rounded-lg p-4 text-sm ${
            msg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Filters Bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم المقابلة أو اسم التلميذ..."
            className="w-full max-w-sm rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-emerald-500 focus:outline-none"
          />
          <div className="flex items-center gap-1 text-sm text-gray-600">
            <span>الحالة:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-gray-300 px-2 py-1 text-sm focus:border-emerald-500 focus:outline-none"
            >
              <option value="ALL">الكل</option>
              <option value="SCHEDULED">مبرمجة</option>
              <option value="DONE">منجزة</option>
              <option value="CANCELLED">ملغاة</option>
            </select>
          </div>
        </div>
        <div className="text-xs text-gray-500">
          إجمالي النتائج: <strong className="text-gray-900">{filtered.length}</strong> مقابلة
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">جاري تحميل المقابلات...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            لا توجد مقابلات مسجلة تطابق معايير البحث.
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200 text-right text-sm">
            <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">رقم المقابلة</th>
                <th className="px-4 py-3">النوع</th>
                <th className="px-4 py-3">المعني بالأمر</th>
                <th className="px-4 py-3">التشخيص المحدد</th>
                <th className="px-4 py-3">التاريخ والوقت</th>
                <th className="px-4 py-3">الحالة والنتيجة</th>
                <th className="px-4 py-3 text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-semibold text-gray-900">
                    {item.formattedNumber || `#${item.number}`}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        item.kind === 'INDIVIDUAL'
                          ? 'bg-blue-50 text-blue-700'
                          : 'bg-purple-50 text-purple-700'
                      }`}
                    >
                      {item.kind === 'INDIVIDUAL' ? 'فردية' : 'جماعية'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-700">
                    {item.kind === 'INDIVIDUAL'
                      ? item.student?.fullName || 'غير محدد'
                      : 'مجموعة تلاميذ'}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {item.diagnosisSnapshot ? (
                      <div>
                        <span className="font-medium text-gray-900">
                          {item.diagnosisSnapshot.titleAr}
                        </span>
                        <span className="block text-xs text-gray-400">
                          {item.diagnosisSnapshot.categoryAr}
                        </span>
                      </div>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {item.conductedAt
                      ? new Date(item.conductedAt).toLocaleDateString('ar-DZ')
                      : item.scheduledAt
                        ? `مبرمجة: ${new Date(item.scheduledAt).toLocaleDateString('ar-DZ')}`
                        : new Date(item.createdAt).toLocaleDateString('ar-DZ')}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1">
                      <span
                        className={`inline-flex w-fit items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                          item.status === 'DONE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.status === 'CANCELLED'
                              ? 'bg-gray-100 text-gray-600'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.status === 'DONE'
                          ? 'منجزة'
                          : item.status === 'CANCELLED'
                            ? 'ملغاة'
                            : 'مبرمجة'}
                      </span>
                      {item.outcome && (
                        <span className="text-xs text-gray-500">
                          النتيجة:{' '}
                          {item.outcome === 'RESOLVED'
                            ? 'تم الحل'
                            : item.outcome === 'CONTINUE'
                              ? 'متابعة'
                              : 'تحويل'}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-left">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/casework/interviews/${item.id}`}
                        className="rounded border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100"
                      >
                        فتح
                      </Link>
                      {item.status !== 'CANCELLED' && (
                        <button
                          onClick={() => handleCancel(item.id)}
                          className="rounded border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                        >
                          إلغاء
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* New Interview Modal */}
      {newModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900">برمجة مقابلة جديدة</h2>
            <p className="mt-1 text-xs text-gray-500">
              سيتم توليد الرقم الترتيبي السنوي للمقابلة تلقائياً.
            </p>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700">نوع المقابلة</label>
                <div className="mt-1.5 flex gap-4">
                  <label className="flex items-center gap-1.5 text-sm text-gray-700">
                    <input
                      type="radio"
                      name="kind"
                      value="INDIVIDUAL"
                      checked={newKind === 'INDIVIDUAL'}
                      onChange={() => setNewKind('INDIVIDUAL')}
                    />
                    فردية
                  </label>
                  <label className="flex items-center gap-1.5 text-sm text-gray-700">
                    <input
                      type="radio"
                      name="kind"
                      value="GROUP"
                      checked={newKind === 'GROUP'}
                      onChange={() => setNewKind('GROUP')}
                    />
                    جماعية
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">
                  تاريخ وتوقيت البرمجة (اختياري)
                </label>
                <input
                  type="datetime-local"
                  value={newScheduledAt}
                  onChange={(e) => setNewScheduledAt(e.target.value)}
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">
                  ملاحظات أو هدف الجلسة
                </label>
                <textarea
                  rows={3}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="موضوع أو سبب برمجة المقابلة..."
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewModalOpen(false)}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {creating ? 'جاري الحفظ...' : 'إنشاء المقابلة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
