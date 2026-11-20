'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { DiagnosisView, FollowUpRow, GroupRow } from '@oriachad/shared';
import { formatClassCodeAr } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { KanbanPipeline } from '@/components/odoo/KanbanPipeline';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import {
  OdooBadgeSelect,
  type OdooBadgeSelectOption,
  OdooInput,
  OdooMany2One,
  type Many2OneOption,
  OdooProgressBar,
  OdooTextarea,
} from '@/components/odoo/inputs';
import { OdooGroup } from '@/components/odoo/layout';
import { apiFetch } from '@/lib/api';
import { useUrlParam } from '@/lib/use-url-param';

const STATUS_AR: Record<FollowUpRow['status'], string> = {
  OPEN: 'مفتوحة',
  RESOLVED: 'محلولة',
  REFERRED: 'محالة',
};

const FILTER_BADGE_OPTIONS: OdooBadgeSelectOption[] = [
  { value: 'all', label: 'جميع الحالات' },
  { value: 'open', label: 'مفتوحة ونشطة' },
  { value: 'stale', label: 'متوقفة وبحاجة تدخل' },
  { value: 'closed', label: 'مكتملة ومحالة' },
];

type FollowUpListItem = Omit<FollowUpRow, 'id'> & { id: string };

export default function FollowUpsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<FollowUpRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Search & view filter
  const [searchQuery, setSearchQuery] = useUrlParam('q', '');
  const [viewParam, setViewParam] = useUrlParam('view', 'kanban');
  const [currentView, setCurrentView] = useState<OdooViewType>(
    (viewParam as OdooViewType) || 'kanban',
  );

  const [filterState, setFilterState] = useState<'all' | 'open' | 'stale' | 'closed'>('all');
  const [groupByStatus, setGroupByStatus] = useState(false);
  const [sortBy, setSortBy] = useState<string>('lastActivityOn');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Create follow-up modal state
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newKind, setNewKind] = useState<'INDIVIDUAL' | 'GROUP'>('INDIVIDUAL');
  const [newTitleAr, setNewTitleAr] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newResourceUrl, setNewResourceUrl] = useState('');
  const [newStudentId, setNewStudentId] = useState<string | null>(null);
  const [newStudentLabel, setNewStudentLabel] = useState('');
  const [newGroupId, setNewGroupId] = useState<string | null>(null);
  const [newGroupLabel, setNewGroupLabel] = useState('');
  const [newDiagnosisId, setNewDiagnosisId] = useState<string | null>(null);
  const [newDiagnosisLabel, setNewDiagnosisLabel] = useState('');

  const [stats, setStats] = useState({ total: 0, closed: 0 });
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const qs = new URLSearchParams();
    qs.set('limit', '50');
    if (searchQuery.trim()) qs.set('q', searchQuery.trim());
    if (filterState === 'open') { qs.set('status', 'OPEN'); qs.set('stale', 'false'); }
    else if (filterState === 'stale') { qs.set('status', 'OPEN'); qs.set('stale', 'true'); }
    else if (filterState === 'closed') qs.set('status', 'CLOSED');
    qs.set('sortBy', groupByStatus ? 'status' : sortBy);
    qs.set('sortOrder', sortOrder);

    const timer = setTimeout(() => {
      apiFetch<{ items?: FollowUpRow[]; total?: number; stats?: { total: number; closed: number } } | FollowUpRow[]>(`/follow-ups?${qs}`)
        .then((res) => {
          if (Array.isArray(res)) {
            setRows(res);
            setStats({ total: res.length, closed: res.filter((r) => r.status !== 'OPEN').length });
          } else {
            setRows(Array.isArray(res?.items) ? res.items : []);
            setStats(res?.stats ?? { total: 0, closed: 0 });
          }
        })
        .catch((e: unknown) => setError(e instanceof Error ? e.message : 'فشل التحميل.'));
    }, searchQuery.trim() ? 300 : 0);
    return () => clearTimeout(timer);
  }, [searchQuery, filterState, sortBy, sortOrder, groupByStatus, refreshKey]);

  const searchStudents = useCallback(async (q: string): Promise<Many2OneOption[]> => {
    const data = await apiFetch<{ items: Array<{ id: number; fullName: string; classCode?: string | null }> }>(
      `/students?q=${encodeURIComponent(q)}&limit=20`,
    );
    return data.items.map((s) => ({
      id: String(s.id),
      label: s.classCode ? `${s.fullName} · ${formatClassCodeAr(s.classCode)}` : s.fullName,
    }));
  }, []);

  const searchGroups = useCallback(async (q: string): Promise<Many2OneOption[]> => {
    const data = await apiFetch<{ items: GroupRow[]; total: number }>(`/groups?limit=20${q ? `&q=${encodeURIComponent(q)}` : ''}`);
    return data.items.map((g) => ({ id: String(g.id), label: `${g.nameAr} (${g.membersCount} عضو)` }));
  }, []);

  const searchDiagnoses = useCallback(async (q: string): Promise<Many2OneOption[]> => {
    const data = await apiFetch<DiagnosisView[]>(`/diagnoses${q ? `?q=${encodeURIComponent(q)}` : ''}`);
    return data.map((d) => ({ id: String(d.id), label: `${d.categoryAr} — ${d.titleAr}` }));
  }, []);


  const resetModal = () => {
    setNewModalOpen(false);
    setNewKind('INDIVIDUAL');
    setNewStudentId(null);
    setNewStudentLabel('');
    setNewGroupId(null);
    setNewGroupLabel('');
    setNewDiagnosisId(null);
    setNewDiagnosisLabel('');
    setNewTitleAr('');
    setNewDescription('');
    setNewResourceUrl('');
  };

  const handleCreateFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newKind === 'INDIVIDUAL' && !newStudentId) {
      setMsg({ type: 'err', text: 'اختر التلميذ أولاً.' });
      return;
    }
    if (newKind === 'GROUP' && !newGroupId) {
      setMsg({ type: 'err', text: 'اختر المجموعة أولاً.' });
      return;
    }
    if (!newTitleAr.trim()) {
      setMsg({ type: 'err', text: 'أدخل عنوان المتابعة.' });
      return;
    }
    setCreating(true);
    setMsg(null);
    try {
      const body: Record<string, unknown> = {
        kind: newKind,
        titleAr: newTitleAr.trim(),
      };
      if (newKind === 'INDIVIDUAL') body.studentId = Number(newStudentId);
      else body.groupId = Number(newGroupId);
      if (newDiagnosisId) body.diagnosisId = Number(newDiagnosisId);
      if (newDescription.trim()) body.description = newDescription.trim();
      if (newResourceUrl.trim()) body.resourceUrl = newResourceUrl.trim();

      const created = await apiFetch<{ id: number }>('/follow-ups', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      resetModal();
      setMsg({ type: 'ok', text: 'تم فتح المتابعة بنجاح.' });
      setRefreshKey((k) => k + 1);
      router.push(`/casework/follow-ups/${created.id}`);
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إنشاء المتابعة.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleViewChange = (v: OdooViewType) => {
    setCurrentView(v);
    setViewParam(v);
  };

  const totalCount = stats?.total ?? 0;
  const closedCount = stats?.closed ?? 0;
  const closedRatio = totalCount > 0 ? Math.round((closedCount / totalCount) * 100) : 0;

  const KIND_AR: Record<string, string> = { INDIVIDUAL: 'فردية', GROUP: 'جماعية' };

  const columns: OdooListColumn<FollowUpListItem>[] = [
    {
      key: 'number',
      label: '#',
      sortable: true,
      render: (_val, r) => (
        <span className="font-mono text-xs text-muted-foreground tabular-nums">{r.number}</span>
      ),
    },
    {
      key: 'titleAr',
      label: 'عنوان المتابعة',
      sortable: true,
      render: (_val, r) => (
        <div>
          <Link
            href={`/casework/follow-ups/${r.id}`}
            className="font-bold text-sm text-foreground hover:text-primary transition-colors block"
          >
            {r.titleAr}
          </Link>
          <span className="text-xs text-muted-foreground">
            {r.kind === 'GROUP' ? r.groupName : r.studentName}
          </span>
        </div>
      ),
    },
    {
      key: 'kind',
      label: 'النوع',
      sortable: true,
      render: (_val, r) => (
        <span className={`rounded px-2 py-0.5 text-xs font-semibold ${r.kind === 'GROUP' ? 'bg-violet-100 text-violet-800' : 'bg-blue-100 text-blue-800'}`}>
          {KIND_AR[r.kind]}
        </span>
      ),
    },
    {
      key: 'studentName',
      label: 'التلميذ / المجموعة',
      sortable: true,
      render: (_val, r) =>
        r.kind === 'GROUP' ? (
          <span className="text-xs font-medium text-foreground">{r.groupName ?? '—'}</span>
        ) : (
          <Link
            href={`/students/${r.studentId}`}
            className="text-xs font-medium text-foreground hover:underline"
          >
            {r.studentName ?? '—'}
          </Link>
        ),
    },
    {
      key: 'diagnosisTitle',
      label: 'التشخيص',
      sortable: true,
      render: (_val, r) => (
        <span className="text-xs text-muted-foreground">{r.diagnosisTitle ?? '—'}</span>
      ),
    },
    {
      key: 'status',
      label: 'الحالة',
      sortable: true,
      render: (_val, r) => (
        <div className="flex items-center gap-1.5">
          <span className="rounded bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">
            {STATUS_AR[r.status]}
          </span>
          {r.stale && (
            <span className="rounded bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-800">
              متوقفة
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'openedOn',
      label: 'تاريخ الفتح',
      sortable: true,
      render: (_val, r) => (
        <span className="text-xs text-muted-foreground tabular-nums">{r.openedOn}</span>
      ),
    },
    {
      key: 'lastActivityOn',
      label: 'آخر نشاط',
      sortable: true,
      render: (_val, r) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {r.lastActivityOn || '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, r) => (
        <Link
          href={`/casework/follow-ups/${r.id}`}
          className="text-xs font-medium text-primary hover:underline"
        >
          عرض السجل ←
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* 1. ControlPanel Header */}
      <ControlPanel
        breadcrumbs={[
          { label: 'المتابعة والإرشاد', href: '/casework/follow-ups' },
          { label: 'المتابعات' },
        ]}
        primaryAction={{
          label: '+ متابعة جديدة',
          onClick: () => setNewModalOpen(true),
        }}
        secondaryActions={
          <Link
            href="/casework/interviews"
            className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted transition-colors"
          >
            سجل المقابلات
          </Link>
        }
        searchPlaceholder="بحث بعنوان المتابعة أو اسم التلميذ…"
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterOptions={[
          { id: 'all', label: 'جميع الحالات', active: filterState === 'all' },
          { id: 'open', label: 'مفتوحة ونشطة', active: filterState === 'open' },
          { id: 'stale', label: 'متوقفة وبحاجة تدخل', active: filterState === 'stale' },
          { id: 'closed', label: 'مكتملة ومحالة', active: filterState === 'closed' },
        ]}
        onFilterToggle={(id) => setFilterState((prev) => (prev === id ? 'all' : (id as typeof filterState)))}
        groupByOptions={[
          { id: 'status', label: 'الحالة والمآل', active: groupByStatus },
        ]}
        onGroupByToggle={(id) => {
          if (id === 'status') setGroupByStatus((prev) => !prev);
        }}
        activeFilters={
          filterState !== 'all'
            ? [
                {
                  id: filterState,
                  label: FILTER_BADGE_OPTIONS.find((o) => o.value === filterState)?.label || filterState,
                },
              ]
            : []
        }
        onFilterRemove={() => setFilterState('all')}
        currentView={currentView}
        onViewChange={handleViewChange}
        availableViews={['kanban', 'list']}
      />

      {/* 2. Filter Pills and Progress Bar Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">التصفية:</span>
          <OdooBadgeSelect
            options={FILTER_BADGE_OPTIONS}
            value={filterState}
            onChange={(val) => setFilterState(val as typeof filterState)}
            size="sm"
          />
        </div>

        <div className="w-full sm:w-72 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>نسبة إغلاق الحالات ({closedCount} من {totalCount})</span>
            <span className="font-semibold text-foreground tabular-nums">{closedRatio}%</span>
          </div>
          <OdooProgressBar
            value={closedCount}
            max={totalCount || 1}
            variant="semantic"
            size="md"
          />
        </div>
      </div>

      {msg && (
        <div
          role="alert"
          className={`p-4 rounded-xl text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800'
              : 'bg-destructive/10 border-destructive/20 text-destructive'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* 3. Main Content: Kanban Pipeline or List View */}
      {currentView === 'kanban' ? (
        <KanbanPipeline items={rows} />
      ) : (
        <OdooListView<FollowUpListItem>
          columns={columns}
          data={rows.map((r) => ({ ...r, id: String(r.id) }))}
          onSort={(key, direction) => {
            const field = key === 'number' ? 'number' : key === 'openedOn' ? 'openedOn' : key === 'status' ? 'status' : 'lastActivityOn';
            setSortBy(field);
            setSortOrder(direction);
          }}
          emptyMessage="لا توجد متابعات مطابقة لشروط البحث"
        />
      )}

      {/* Create Follow-Up Modal */}
      {newModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-lg font-bold text-foreground">فتح متابعة جديدة</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  أنشئ حالة متابعة لتلميذ أو مجموعة وسجّل المقابلات المرتبطة بها.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateFollowUp} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
                {/* Kind toggle */}
                <OdooGroup title="نوع المتابعة" colSpan={1}>
                  <div className="flex gap-2">
                    {(['INDIVIDUAL', 'GROUP'] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => { setNewKind(k); setNewStudentId(null); setNewStudentLabel(''); setNewGroupId(null); setNewGroupLabel(''); }}
                        className={`flex-1 rounded-md border px-3 py-2 text-xs font-semibold transition-colors ${
                          newKind === k
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-input bg-card text-muted-foreground hover:bg-muted'
                        }`}
                      >
                        {k === 'INDIVIDUAL' ? 'فردية (تلميذ)' : 'جماعية (مجموعة)'}
                      </button>
                    ))}
                  </div>
                </OdooGroup>

                {/* Student or Group picker */}
                {newKind === 'INDIVIDUAL' ? (
                  <OdooGroup title="التلميذ المعني" colSpan={1}>
                    <OdooMany2One
                      value={newStudentId}
                      onChange={(id) => { setNewStudentId(id); if (!id) setNewStudentLabel(''); }}
                      search={searchStudents}
                      placeholder="ابحث بالاسم..."
                      initialLabel={newStudentLabel}
                    />
                  </OdooGroup>
                ) : (
                  <OdooGroup title="المجموعة المعنية" colSpan={1}>
                    <OdooMany2One
                      value={newGroupId}
                      onChange={(id) => { setNewGroupId(id); if (!id) setNewGroupLabel(''); }}
                      search={searchGroups}
                      placeholder="ابحث عن مجموعة..."
                      initialLabel={newGroupLabel}
                    />
                  </OdooGroup>
                )}

                {/* Diagnosis selector */}
                <OdooGroup title="التشخيص (اختياري)" colSpan={1}>
                  <OdooMany2One
                    value={newDiagnosisId}
                    onChange={(id) => { setNewDiagnosisId(id); if (!id) setNewDiagnosisLabel(''); }}
                    search={searchDiagnoses}
                    placeholder="ابحث عن تشخيص..."
                    initialLabel={newDiagnosisLabel}
                  />
                </OdooGroup>

                {/* Title & details */}
                <OdooGroup title="تفاصيل المتابعة" colSpan={1}>
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-foreground">عنوان المتابعة</label>
                      <OdooInput
                        type="text"
                        value={newTitleAr}
                        onChange={(e) => setNewTitleAr(e.target.value)}
                        onClear={() => setNewTitleAr('')}
                        placeholder="مثال: صعوبات دراسية، توجيه مدرسي..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-foreground">الوصف (اختياري)</label>
                      <OdooTextarea
                        value={newDescription}
                        onChange={(e) => setNewDescription(e.target.value)}
                        placeholder="وصف تفصيلي للحالة..."
                        rows={3}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-foreground">رابط مرجعي (اختياري)</label>
                      <OdooInput
                        type="url"
                        value={newResourceUrl}
                        onChange={(e) => setNewResourceUrl(e.target.value)}
                        onClear={() => setNewResourceUrl('')}
                        placeholder="https://..."
                      />
                    </div>
                  </div>
                </OdooGroup>
              </div>

              <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={resetModal}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  {creating ? 'جاري الحفظ…' : 'فتح المتابعة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
