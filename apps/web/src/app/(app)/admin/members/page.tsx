'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, ShieldAlert, Users } from 'lucide-react';
import { AccountStatus, type MemberRow, type SchoolType } from '@oriachad/shared';
import { ListPage, type ListPageColumn } from '@/components/list-page';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { adminMembersService } from '@/services/admin-members.service';
import { establishmentsService } from '@/services/establishments.service';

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

const MEMBERS_PAGE_SIZE = 25;

const STATUS_QUICK_FILTERS = [
  { id: AccountStatus.PENDING, label: 'قيد المراجعة' },
  { id: AccountStatus.ACTIVE, label: 'مفعّل' },
  { id: AccountStatus.SUSPENDED, label: 'معلّق' },
  { id: AccountStatus.REJECTED, label: 'مرفوض' },
] as const;

const MEMBERS_SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'الأحدث طلباً' },
  { value: 'createdAt:asc', label: 'الأقدم طلباً' },
  { value: 'fullName:asc', label: 'الاسم (أ-ي)' },
] as const;

export default function AdminMembersPage() {
  const [selectedStatus, setSelectedStatus] = useState<AccountStatus>(AccountStatus.PENDING);
  const [wilaya, setWilaya] = useState('');
  const [wilayas, setWilayas] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = useState<OdooViewType>('list');
  const [page, setPage] = useState(1);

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
    establishmentsService
      .wilayas()
      .then(setWilayas)
      .catch(() => {});
  }, []);

  const loadMembers = useCallback(() => {
    setLoading(true);
    setError(null);
    adminMembersService
      .list({
        status: selectedStatus,
        page,
        pageSize: MEMBERS_PAGE_SIZE,
        wilaya,
        q: search,
        sortBy,
        sortOrder,
      })
      .then((res) => {
        setMembers(res.items);
        setTotal(res.total);
        setSelectedIds([]);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'فشل تحميل قائمة الأعضاء');
      })
      .finally(() => setLoading(false));
  }, [selectedStatus, page, wilaya, search, sortBy, sortOrder]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  useEffect(() => {
    setPage(1);
  }, [selectedStatus, wilaya, search, sortBy, sortOrder]);

  const handleBulkActivate = async () => {
    if (selectedIds.length === 0) return;
    setLoading(true);
    try {
      await adminMembersService.activate({ userIds: selectedIds.map(Number) });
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
      await adminMembersService.reject(rejectingUserId, { reason: rejectReason.trim() });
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
      await adminMembersService.suspend(userId);
      loadMembers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل تعليق الحساب');
    }
  };

  const handleReinstate = async (userId: number) => {
    try {
      await adminMembersService.reinstate(userId);
      loadMembers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل إعادة التفعيل');
    }
  };

  const activateOne = async (userId: number) => {
    try {
      await adminMembersService.activate({ userIds: [userId] });
      loadMembers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل التفعيل');
    }
  };

  const handleTogglePastYearEdit = async (userId: number, currentVal: boolean) => {
    try {
      await adminMembersService.setPastYearEdit(userId, { enabled: !currentVal });
      loadMembers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل تحديث الصلاحية');
    }
  };

  const columns: ListPageColumn<MemberRow>[] = [
    {
      key: 'fullName',
      label: 'المستشار',
      sortable: true,
      render: (m) => (
        <div>
          <div className="font-semibold text-slate-900">{m.fullName}</div>
          <div className="text-xs text-slate-500" dir="ltr">
            {m.email} · {m.phone}
          </div>
        </div>
      ),
    },
    {
      key: 'establishmentName',
      label: 'المؤسسة والولاية',
      sortable: true,
      render: (m) => (
        <div>
          <div className="text-slate-800">{m.establishmentName || 'غير محدد'}</div>
          <div className="text-xs text-slate-500">{m.wilaya}</div>
        </div>
      ),
    },
    {
      key: 'schoolType',
      label: 'الطور',
      render: (m) => (
        <span className="text-slate-500">
          {m.schoolType ? SCHOOL_TYPE_LABELS[m.schoolType] : '—'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      label: 'تاريخ الطلب',
      sortable: true,
      render: (m) => (
        <span className="text-xs text-slate-500 tabular-nums">
          {new Date(m.createdAt).toLocaleDateString('ar-DZ')}
        </span>
      ),
    },
    {
      key: 'attestationFileId',
      label: 'الشهادة',
      render: (m) =>
        m.attestationFileId ? (
          <button
            type="button"
            onClick={() => setPreviewFileId(m.attestationFileId)}
            className="text-xs font-medium text-blue-600 hover:underline"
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
      render: (m) =>
        m.status === AccountStatus.ACTIVE ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleTogglePastYearEdit(m.id, Boolean(m.canEditPastYears));
            }}
            className={`px-2.5 py-1 text-xs rounded-full font-medium transition-colors ${
              m.canEditPastYears
                ? 'bg-blue-100 text-blue-800 hover:bg-blue-200 border border-blue-300'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
            }`}
          >
            {m.canEditPastYears ? 'مفعّل (إيقاف)' : 'معطّل (تفعيل)'}
          </button>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      render: (m) => {
        if (m.status === 'PENDING') {
          return (
            <ListPage.RowActions
              primary={{
                label: 'تفعيل',
                tone: 'dark',
                onClick: () => void activateOne(m.id),
              }}
              menuItems={[
                {
                  label: 'رفض الطلب',
                  variant: 'danger',
                  onClick: () => setRejectingUserId(m.id),
                },
              ]}
            />
          );
        }
        if (m.status === 'ACTIVE') {
          return (
            <ListPage.RowActions
              primary={{
                label: 'تعليق الحساب',
                onClick: () => handleSuspend(m.id),
              }}
            />
          );
        }
        if (m.status === 'SUSPENDED') {
          return (
            <ListPage.RowActions
              primary={{
                label: 'إعادة التفعيل',
                onClick: () => handleReinstate(m.id),
              }}
            />
          );
        }
        return <span className="text-xs text-slate-400">—</span>;
      },
    },
  ];

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'الإدارة', href: '/admin' }, { label: 'الأعضاء' }]}
        title="إدارة الأعضاء والمستشارين"
        subtitle="متابعة وتفعيل حسابات مستشاري التوجيه ومراجعة الاعتمادات"
        actions={
          selectedStatus === AccountStatus.PENDING && selectedIds.length > 0 ? (
            <button
              type="button"
              onClick={handleBulkActivate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
            >
              تفعيل المحدد ({selectedIds.length})
            </button>
          ) : undefined
        }
      />

      <ListPage.Alert
        message={error ? { type: 'err', text: error } : null}
        onDismiss={() => setError(null)}
      />

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="إجمالي النتائج"
          value={total}
          loading={loading}
          tone="slate"
          icon={<Users className="size-4" />}
        />
        <ListPage.KpiCard
          label="قيد المراجعة"
          value={selectedStatus === AccountStatus.PENDING ? total : '—'}
          loading={loading}
          tone="amber"
          active={selectedStatus === AccountStatus.PENDING}
          onClick={() => setSelectedStatus(AccountStatus.PENDING)}
          icon={<Clock className="size-4" />}
        />
        <ListPage.KpiCard
          label="مفعّل"
          value={selectedStatus === AccountStatus.ACTIVE ? total : '—'}
          loading={loading}
          tone="emerald"
          active={selectedStatus === AccountStatus.ACTIVE}
          onClick={() => setSelectedStatus(AccountStatus.ACTIVE)}
          icon={<CheckCircle2 className="size-4" />}
        />
        <ListPage.KpiCard
          label="معلّق / مرفوض"
          value={
            selectedStatus === AccountStatus.SUSPENDED || selectedStatus === AccountStatus.REJECTED
              ? total
              : '—'
          }
          loading={loading}
          tone="rose"
          active={selectedStatus === AccountStatus.SUSPENDED}
          onClick={() => setSelectedStatus(AccountStatus.SUSPENDED)}
          icon={<ShieldAlert className="size-4" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="بحث باسم المستشار أو البريد أو المؤسسة…"
          quickFilters={STATUS_QUICK_FILTERS}
          activeQuickFilter={selectedStatus}
          onQuickFilterChange={(id) => setSelectedStatus(id as AccountStatus)}
          filtersSlot={
            wilayas.length > 0 ? (
              <select
                value={wilaya}
                onChange={(e) => setWilaya(e.target.value)}
                aria-label="تصفية حسب الولاية"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-xs focus:outline-none focus:ring-1 focus:ring-slate-400"
              >
                <option value="">كل الولايات</option>
                {wilayas.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            ) : null
          }
          sortOptions={MEMBERS_SORT_OPTIONS}
          sortValue={`${sortBy}:${sortOrder}`}
          onSortChange={(val) => {
            const [field, dir] = val.split(':') as [string, 'asc' | 'desc'];
            setSortBy(field);
            setSortOrder(dir);
          }}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          availableViews={['list', 'kanban']}
        />

        {viewMode === 'kanban' ? (
          <ListPage.Kanban
            items={members}
            getItemKey={(m) => m.id}
            loading={loading}
            loadingMessage="جاري التحميل…"
            emptyMessage="لا توجد طلبات في هذه الفئة."
            renderCard={(m) => (
              <div className="p-4 border border-slate-200/80 rounded-xl bg-white space-y-2 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-slate-900 text-sm">{m.fullName}</div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {STATUS_LABELS[m.status]}
                  </span>
                </div>
                <div className="text-xs text-slate-500">{m.establishmentName || 'غير محدد'} · {m.wilaya}</div>
                <div className="text-xs text-slate-400" dir="ltr">{m.email}</div>
              </div>
            )}
          />
        ) : (
          <ListPage.Table
            columns={columns}
            items={members}
            getRowKey={(m) => m.id}
            loading={loading}
            loadingMessage="جاري التحميل…"
            emptyMessage="لا توجد طلبات في هذه الفئة."
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(col, dir) => {
              setSortBy(col);
              setSortOrder(dir);
            }}
            selectedIds={selectedStatus === AccountStatus.PENDING ? selectedIds : undefined}
            onSelectChange={
              selectedStatus === AccountStatus.PENDING
                ? (ids) => setSelectedIds(ids.map(String))
                : undefined
            }
          />
        )}

        <ListPage.Pagination
          page={page}
          limit={MEMBERS_PAGE_SIZE}
          total={total}
          onPageChange={setPage}
        />
      </ListPage.Card>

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
          <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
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
    </ListPage>
  );
}
