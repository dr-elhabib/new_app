'use client';

import { useEffect, useState } from 'react';
import { AccountStatus, type MemberRow, type SchoolType } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooEmptyState } from '@/components/odoo/inputs';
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

type MemberListItem = Omit<MemberRow, 'id'> & { id: string };

export default function AdminMembersPage() {
  const [selectedStatus, setSelectedStatus] = useState<AccountStatus>(AccountStatus.PENDING);
  const [wilaya, setWilaya] = useState('');
  const [wilayas, setWilayas] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [groupByWilaya, setGroupByWilaya] = useState(false);

  const [members, setMembers] = useState<MemberRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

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

  const handleBulkActivate = async () => {
    if (selectedIds.length === 0) return;
    setLoading(true);
    try {
      await apiFetch('/admin/members/activate', {
        method: 'POST',
        body: JSON.stringify({ userIds: selectedIds.map(Number) }),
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

  const handleTogglePastYearEdit = async (userId: number, currentVal: boolean) => {
    try {
      await apiFetch(`/admin/members/${userId}/past-year-edit`, {
        method: 'POST',
        body: JSON.stringify({ enabled: !currentVal }),
      });
      loadMembers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل تحديث الصلاحية');
    }
  };

  const filteredMembers = members
    .filter((m) => {
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.phone && m.phone.toLowerCase().includes(q)) ||
        (m.establishmentName && m.establishmentName.toLowerCase().includes(q)) ||
        (m.wilaya && m.wilaya.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      if (groupByWilaya) {
        const wilA = a.wilaya || '';
        const wilB = b.wilaya || '';
        const comp = wilA.localeCompare(wilB);
        if (comp !== 0) return comp;
      }
      return a.fullName.localeCompare(b.fullName);
    });

  const filterOptions = [
    ...(Object.keys(STATUS_LABELS) as AccountStatus[]).map((st) => ({
      id: `status-${st}`,
      label: STATUS_LABELS[st],
      active: selectedStatus === st,
    })),
    ...wilayas.slice(0, 15).map((w) => ({
      id: `wilaya-${w}`,
      label: `ولاية: ${w}`,
      active: wilaya === w,
    })),
  ];

  const activeFilters = [
    {
      id: `status-${selectedStatus}`,
      label: STATUS_LABELS[selectedStatus],
    },
    ...(wilaya ? [{ id: `wilaya-${wilaya}`, label: `ولاية: ${wilaya}` }] : []),
  ];

  const columns: OdooListColumn<MemberListItem>[] = [
    {
      key: 'fullName',
      label: 'المستشار',
      sortable: true,
      render: (_val, m) => (
        <div>
          <div className="font-semibold text-foreground">{m.fullName}</div>
          <div className="text-xs text-muted-foreground" dir="ltr">
            {m.email} · {m.phone}
          </div>
        </div>
      ),
    },
    {
      key: 'establishmentName',
      label: 'المؤسسة والولاية',
      sortable: true,
      render: (_val, m) => (
        <div>
          <div className="text-foreground">{m.establishmentName || 'غير محدد'}</div>
          <div className="text-xs text-muted-foreground">{m.wilaya}</div>
        </div>
      ),
    },
    {
      key: 'schoolType',
      label: 'الطور',
      render: (_val, m) => (
        <span className="text-muted-foreground">
          {m.schoolType ? SCHOOL_TYPE_LABELS[m.schoolType] : '—'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      label: 'تاريخ الطلب',
      sortable: true,
      render: (_val, m) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {new Date(m.createdAt).toLocaleDateString('ar-DZ')}
        </span>
      ),
    },
    {
      key: 'attestationFileId',
      label: 'الشهادة',
      render: (_val, m) =>
        m.attestationFileId ? (
          <button
            type="button"
            onClick={() => setPreviewFileId(m.attestationFileId)}
            className="text-xs font-medium text-primary hover:underline"
          >
            معاينة الشهادة
          </button>
        ) : (
          <span className="text-xs text-amber-600">لم تُرفع بعد</span>
        ),
    },
    {
      key: 'canEditPastYears',
      label: 'تعديل السنوات السابقة',
      render: (_val, m) =>
        m.status === AccountStatus.ACTIVE ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleTogglePastYearEdit(Number(m.id), Boolean(m.canEditPastYears));
            }}
            className={`px-2.5 py-1 text-xs rounded-full font-medium transition-colors ${
              m.canEditPastYears
                ? 'bg-blue-100 text-blue-800 hover:bg-blue-200 border border-blue-300'
                : 'bg-muted text-muted-foreground hover:bg-muted/80 border border-border'
            }`}
          >
            {m.canEditPastYears ? 'مفعّل (إيقاف)' : 'معطّل (تفعيل)'}
          </button>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      render: (_val, m) => (
        <div className="flex items-center gap-2">
          {m.status === 'PENDING' && (
            <>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch('/admin/members/activate', {
                    method: 'POST',
                    body: JSON.stringify({ userIds: [Number(m.id)] }),
                  });
                  loadMembers();
                }}
                className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                تفعيل
              </button>
              <button
                type="button"
                onClick={() => setRejectingUserId(Number(m.id))}
                className="rounded bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive hover:bg-destructive/20 transition-colors"
              >
                رفض
              </button>
            </>
          )}
          {m.status === 'ACTIVE' && (
            <button
              type="button"
              onClick={() => handleSuspend(Number(m.id))}
              className="text-xs text-destructive hover:underline"
            >
              تعليق الحساب
            </button>
          )}
          {m.status === 'SUSPENDED' && (
            <button
              type="button"
              onClick={() => handleReinstate(Number(m.id))}
              className="text-xs text-emerald-600 hover:underline"
            >
              إعادة التفعيل
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <h1 className="sr-only">إدارة الأعضاء والمستشارين</h1>
      <ControlPanel
        breadcrumbs={[{ label: 'الإدارة', href: '/admin' }, { label: 'الأعضاء' }]}
        searchPlaceholder="بحث باسم المستشار أو البريد أو المؤسسة..."
        searchQuery={search}
        onSearchChange={setSearch}
        filterOptions={filterOptions}
        onFilterToggle={(id) => {
          if (id.startsWith('status-')) {
            const st = id.replace('status-', '') as AccountStatus;
            setSelectedStatus(st);
          } else if (id.startsWith('wilaya-')) {
            const w = id.replace('wilaya-', '');
            setWilaya((prev) => (prev === w ? '' : w));
          }
        }}
        groupByOptions={[
          { id: 'wilaya', label: 'الولاية', active: groupByWilaya },
        ]}
        onGroupByToggle={(id) => {
          if (id === 'wilaya') setGroupByWilaya((prev) => !prev);
        }}
        activeFilters={activeFilters}
        onFilterRemove={(id) => {
          if (id.startsWith('wilaya-')) setWilaya('');
        }}
        primaryAction={
          selectedStatus === AccountStatus.PENDING && selectedIds.length > 0
            ? {
                label: `تفعيل المحدد (${selectedIds.length})`,
                onClick: handleBulkActivate,
              }
            : undefined
        }
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl text-sm border bg-destructive/10 border-destructive/20 text-destructive flex items-center justify-between"
        >
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">جاري التحميل…</div>
      ) : filteredMembers.length === 0 ? (
        <OdooEmptyState
          title="لا توجد طلبات في هذه الفئة."
          description="سيظهر هنا أعضاء الفئة المختارة عند توفرهم."
        />
      ) : (
        <OdooListView<MemberListItem>
          columns={columns}
          data={filteredMembers.map((m) => ({ ...m, id: String(m.id) }))}
          selectedIds={selectedStatus === AccountStatus.PENDING ? selectedIds : undefined}
          onSelectChange={
            selectedStatus === AccountStatus.PENDING ? setSelectedIds : undefined
          }
          emptyMessage="لا توجد طلبات في هذه الفئة."
        />
      )}

      {/* Attestation Preview Modal */}
      {previewFileId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-4xl h-[86vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <h2 className="text-base font-bold text-foreground">معاينة شهادة العمل</h2>
              <button
                type="button"
                onClick={() => setPreviewFileId(null)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-hidden p-3 min-h-0">
              <iframe
                src={`/api/files/${previewFileId}`}
                className="h-full w-full rounded-xl border border-border bg-background"
                title="معاينة الشهادة"
              />
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectingUserId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[86vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-base font-bold text-foreground">رفض طلب التسجيل</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  يرجى كتابة سبب الرفض؛ سيصل هذا السبب في رسالة بريد إلكتروني للمستشار.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRejectingUserId(null);
                  setRejectReason('');
                }}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="px-6 py-6 space-y-4 overflow-y-auto flex-1 min-h-0">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    سبب الرفض <span className="text-destructive">*</span>
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="مثال: شهادة العمل غير واضحة المعالم، يرجى إعادة رفع مسح ضوئي عالي الجودة."
                    className="w-full rounded-lg border border-input bg-background p-3 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
              </div>

              <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setRejectingUserId(null);
                    setRejectReason('');
                  }}
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={rejecting || rejectReason.trim().length < 3}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-destructive text-destructive-foreground px-5 text-xs font-semibold hover:bg-destructive/90 disabled:opacity-50 transition-colors shadow-xs"
                >
                  {rejecting ? 'جاري الرفض…' : 'تأكيد الرفض'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
