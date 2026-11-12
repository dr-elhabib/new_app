'use client';

import { useEffect, useState } from 'react';
import { AccountStatus, type MemberRow, type SchoolType } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

const STATUS_LABELS: Record<AccountStatus, string> = {
  PENDING: 'قيد المراجعة',
  ACTIVE: 'مفعّل',
  REJECTED: 'مرفوض',
  SUSPENDED: 'معلّق',
};

const SCHOOL_TYPE_LABELS: Record<SchoolType, string> = {
  PRIMARY: 'ابتدائي',
  MIDDLE: 'متوسط',
  SECONDARY: 'ثانوي',
};

export default function AdminMembersPage() {
  const [selectedStatus, setSelectedStatus] = useState<AccountStatus>(AccountStatus.PENDING);
  const [wilaya, setWilaya] = useState('');
  const [wilayas, setWilayas] = useState<string[]>([]);

  const [members, setMembers] = useState<MemberRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Preview attestation modal
  const [previewFileId, setPreviewFileId] = useState<number | null>(null);

  // Reject modal
  const [rejectingUserId, setRejectingUserId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);

  useEffect(() => {
    apiFetch<string[]>('/establishments/wilayas')
      .then(setWilayas)
      .catch(() => {});
  }, []);

  const loadMembers = () => {
    setLoading(true);
    setError(null);
    const query = new URLSearchParams({
      status: selectedStatus,
      page: '1',
      pageSize: '50',
    });
    if (wilaya) query.set('wilaya', wilaya);

    apiFetch<{ items: MemberRow[]; total: number }>(`/admin/members?${query.toString()}`)
      .then((res) => {
        setMembers(res.items);
        setTotal(res.total);
        setSelectedIds([]);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'فشل تحميل قائمة الأعضاء');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMembers();
  }, [selectedStatus, wilaya]);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(members.map((m) => m.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleRow = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleBulkActivate = async () => {
    if (selectedIds.length === 0) return;
    setLoading(true);
    try {
      await apiFetch('/admin/members/activate', {
        method: 'POST',
        body: JSON.stringify({ userIds: selectedIds }),
      });
      loadMembers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل التفعيل');
      setLoading(false);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingUserId || !rejectReason.trim()) return;

    setRejecting(true);
    try {
      await apiFetch(`/admin/members/${rejectingUserId}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: rejectReason.trim() }),
      });
      setRejectingUserId(null);
      setRejectReason('');
      loadMembers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل رفض الطلب');
    } finally {
      setRejecting(false);
    }
  };

  const handleSuspend = async (userId: number) => {
    try {
      await apiFetch(`/admin/members/${userId}/suspend`, { method: 'POST' });
      loadMembers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل تعليق الحساب');
    }
  };

  const handleReinstate = async (userId: number) => {
    try {
      await apiFetch(`/admin/members/${userId}/reinstate`, { method: 'POST' });
      loadMembers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل إعادة التفعيل');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand">إدارة الأعضاء</h1>
          <p className="text-xs text-slate-500">إجمالي الطلبات: {total}</p>
        </div>
        {selectedStatus === AccountStatus.PENDING && selectedIds.length > 0 && (
          <button
            onClick={handleBulkActivate}
            className="rounded bg-brand px-4 py-2 text-sm font-semibold text-white shadow hover:bg-brand-dark"
          >
            تفعيل المحدد ({selectedIds.length})
          </button>
        )}
      </div>

      {error && <div className="rounded bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}

      {/* Status tabs & filters */}
      <div className="flex flex-col gap-4 rounded-lg bg-white p-4 shadow sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(STATUS_LABELS) as AccountStatus[]).map((st) => (
            <button
              key={st}
              onClick={() => setSelectedStatus(st)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                selectedStatus === st
                  ? 'bg-brand text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {STATUS_LABELS[st]}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-64">
          <select
            value={wilaya}
            onChange={(e) => setWilaya(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm text-slate-800"
          >
            <option value="">جميع الولايات</option>
            {wilayas.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Members table */}
      <div className="overflow-x-auto rounded-lg bg-white shadow">
        <table className="w-full text-start text-sm text-slate-800">
          <thead className="border-b bg-slate-50 text-xs text-slate-600">
            <tr>
              {selectedStatus === AccountStatus.PENDING && (
                <th className="p-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.length === members.length && members.length > 0}
                    onChange={handleSelectAll}
                  />
                </th>
              )}
              <th className="p-3 font-semibold">المستشار</th>
              <th className="p-3 font-semibold">المؤسسة والولاية</th>
              <th className="p-3 font-semibold">الطور</th>
              <th className="p-3 font-semibold">تاريخ الطلب</th>
              <th className="p-3 font-semibold">الشهادة</th>
              <th className="p-3 font-semibold">الإجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-slate-500">
                  جاري التحميل...
                </td>
              </tr>
            )}
            {!loading && members.length === 0 && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-slate-500">
                  لا توجد طلبات في هذه الفئة.
                </td>
              </tr>
            )}
            {!loading &&
              members.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  {selectedStatus === AccountStatus.PENDING && (
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(m.id)}
                        onChange={() => handleToggleRow(m.id)}
                      />
                    </td>
                  )}
                  <td className="p-3">
                    <div className="font-semibold">{m.fullName}</div>
                    <div className="text-xs text-slate-500" dir="ltr">
                      {m.email} · {m.phone}
                    </div>
                  </td>
                  <td className="p-3">
                    <div>{m.establishmentName || 'غير محدد'}</div>
                    <div className="text-xs text-slate-500">{m.wilaya}</div>
                  </td>
                  <td className="p-3">
                    {m.schoolType ? SCHOOL_TYPE_LABELS[m.schoolType] : '—'}
                  </td>
                  <td className="p-3 text-xs text-slate-600">
                    {new Date(m.createdAt).toLocaleDateString('ar-DZ')}
                  </td>
                  <td className="p-3">
                    {m.attestationFileId ? (
                      <button
                        onClick={() => setPreviewFileId(m.attestationFileId)}
                        className="text-xs font-medium text-brand underline"
                      >
                        معاينة الشهادة
                      </button>
                    ) : (
                      <span className="text-xs text-amber-600">لم تُرفع بعد</span>
                    )}
                  </td>
                  <td className="p-3 space-x-2 space-x-reverse">
                    {m.status === 'PENDING' && (
                      <>
                        <button
                          onClick={async () => {
                            await apiFetch('/admin/members/activate', {
                              method: 'POST',
                              body: JSON.stringify({ userIds: [m.id] }),
                            });
                            loadMembers();
                          }}
                          className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          تفعيل
                        </button>
                        <button
                          onClick={() => setRejectingUserId(m.id)}
                          className="rounded bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-100"
                        >
                          رفض
                        </button>
                      </>
                    )}
                    {m.status === 'ACTIVE' && (
                      <button
                        onClick={() => handleSuspend(m.id)}
                        className="text-xs text-rose-600 underline"
                      >
                        تعليق الحساب
                      </button>
                    )}
                    {m.status === 'SUSPENDED' && (
                      <button
                        onClick={() => handleReinstate(m.id)}
                        className="text-xs text-emerald-600 underline"
                      >
                        إعادة التفعيل
                      </button>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {/* Attestation Preview Modal */}
      {previewFileId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex h-5/6 w-full max-w-4xl flex-col rounded-lg bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="font-semibold text-slate-800">معاينة شهادة العمل</h2>
              <button
                onClick={() => setPreviewFileId(null)}
                className="text-slate-500 hover:text-slate-800"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-hidden p-2">
              <iframe
                src={`/api/files/${previewFileId}`}
                className="h-full w-full rounded border"
                title="معاينة الشهادة"
              />
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectingUserId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl"
          >
            <h2 className="mb-3 text-lg font-bold text-slate-800">رفض طلب التسجيل</h2>
            <p className="mb-4 text-xs text-slate-600">
              يرجى كتابة سبب الرفض؛ سيصل هذا السبب في رسالة بريد إلكتروني للمستشار.
            </p>
            <textarea
              required
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="مثال: شهادة العمل غير واضحة المعالم، يرجى إعادة رفع مسح ضوئي عالي الجودة."
              className="w-full rounded border border-slate-300 p-2 text-sm text-slate-900"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectingUserId(null);
                  setRejectReason('');
                }}
                className="rounded px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={rejecting || rejectReason.trim().length < 3}
                className="rounded bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {rejecting ? 'جاري الرفض...' : 'تأكيد الرفض'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
