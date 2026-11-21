'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type {
  DiagnosisView,
  FollowUpRow,
  GroupRow,
  GroupView,
  InterviewView,
  StudentSearchResult,
} from '@oriachad/shared';
import { formatClassCodeAr } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { InterviewKanban } from '@/components/odoo/InterviewKanban';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import {
  OdooEmptyState,
  OdooInput,
  OdooMany2One,
  type Many2OneOption,
  OdooRadioGroup,
  OdooSelection,
  OdooTextarea,
} from '@/components/odoo/inputs';
import { OdooGroup, OdooSeparator } from '@/components/odoo/layout';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { apiFetch } from '@/lib/api';
import { useUrlParam } from '@/lib/use-url-param';

type InterviewListItem = Omit<InterviewView, 'id'> & { id: string };

export default function InterviewsListPage() {
  const [interviews, setInterviews] = useState<InterviewView[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [kindFilter, setKindFilter] = useState<'ALL' | 'INDIVIDUAL' | 'GROUP'>('ALL');
  const [groupByKind, setGroupByKind] = useState(false);
  const [sortBy, setSortBy] = useState<string>('number');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [viewParam, setViewParam] = useUrlParam('view', 'list');
  const [currentView, setCurrentView] = useState<OdooViewType>(
    (viewParam as OdooViewType) || 'list',
  );
  const handleViewChange = (v: OdooViewType) => {
    setCurrentView(v);
    setViewParam(v);
  };

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newKind, setNewKind] = useState<'INDIVIDUAL' | 'GROUP'>('INDIVIDUAL');
  const [newScheduledAt, setNewScheduledAt] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [creating, setCreating] = useState(false);
  const [newStudentId, setNewStudentId] = useState<number | null>(null);
  const [newStudentLabel, setNewStudentLabel] = useState<string>('');
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [newGroupId, setNewGroupId] = useState<number | ''>('');
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [newDiagnosisId, setNewDiagnosisId] = useState<number | ''>('');
  const [followUps, setFollowUps] = useState<FollowUpRow[]>([]);
  const [newFollowUpId, setNewFollowUpId] = useState<number | ''>('');

  const [cancelTarget, setCancelTarget] = useState<number | null>(null);

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    qs.set('limit', '50');
    if (statusFilter !== 'ALL') qs.set('status', statusFilter);
    if (kindFilter !== 'ALL') qs.set('kind', kindFilter);
    if (search.trim()) qs.set('q', search.trim());
    qs.set('sortBy', groupByKind ? 'kind' : sortBy);
    qs.set('sortOrder', sortOrder);

    const timer = setTimeout(() => {
      apiFetch<{ items: InterviewView[]; total: number }>(`/interviews?${qs}`)
        .then((res) => setInterviews(res.items))
        .catch((err: unknown) => {
          setMsg({
            type: 'err',
            text: err instanceof Error ? err.message : 'فشل تحميل قائمة المقابلات.',
          });
        })
        .finally(() => setLoading(false));
    }, search.trim() ? 300 : 0);
    return () => clearTimeout(timer);
  }, [statusFilter, kindFilter, search, sortBy, sortOrder, groupByKind, refreshKey]);

  useEffect(() => {
    if (!newModalOpen) return;
    apiFetch<DiagnosisView[]>('/diagnoses')
      .then(setDiagnoses)
      .catch(() => undefined);
    apiFetch<{ items: GroupRow[]; total: number }>('/groups?limit=100')
      .then((res) => setGroups(res.items))
      .catch(() => undefined);
    apiFetch<FollowUpRow[]>('/follow-ups?status=open&limit=100')
      .then((res) => setFollowUps(Array.isArray(res) ? res : []))
      .catch(() => undefined);
  }, [newModalOpen]);

  const handleFollowUpChange = (fuId: number | '') => {
    setNewFollowUpId(fuId);
    if (!fuId) return;
    const fu = followUps.find((f) => f.id === fuId);
    if (fu) {
      if (fu.kind === 'INDIVIDUAL' && fu.studentId) {
        setNewKind('INDIVIDUAL');
        setNewStudentId(fu.studentId);
        setNewStudentLabel(fu.studentName ?? '');
      } else if (fu.kind === 'GROUP' && fu.groupId) {
        setNewKind('GROUP');
        setNewGroupId(fu.groupId);
      }
      if (fu.diagnosisId) {
        setNewDiagnosisId(fu.diagnosisId);
      }
    }
  };

  const searchStudents = useCallback(async (q: string): Promise<Many2OneOption[]> => {
    const term = q.trim();
    try {
      const res = await apiFetch<Array<{ id: number; fullName: string; classCode?: string | null }>>(
        `/students/search?q=${encodeURIComponent(term)}`,
      );
      if (Array.isArray(res) && res.length > 0) {
        return res.map((s) => ({
          id: String(s.id),
          label: s.classCode ? `${s.fullName} · ${formatClassCodeAr(s.classCode)}` : s.fullName,
        }));
      }
    } catch {
      // fallback to list
    }

    try {
      const listData = await apiFetch<{ items: Array<{ id: number; fullName: string; classCode?: string | null }> }>(
        `/students?q=${encodeURIComponent(term)}&limit=25`,
      );
      return (listData.items ?? []).map((s) => ({
        id: String(s.id),
        label: s.classCode ? `${s.fullName} · ${formatClassCodeAr(s.classCode)}` : s.fullName,
      }));
    } catch {
      return [];
    }
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newKind === 'INDIVIDUAL' && !newStudentId) {
      setMsg({ type: 'err', text: 'اختر التلميذ أولًا.' });
      return;
    }
    if (newKind === 'GROUP' && newGroupId === '') {
      setMsg({ type: 'err', text: 'اختر الفوج أولًا.' });
      return;
    }
    setCreating(true);
    setMsg(null);
    try {
      const members =
        newKind === 'GROUP'
          ? (await apiFetch<GroupView>(`/groups/${newGroupId}`)).members.map((m) => m.studentId)
          : undefined;
      const created = await apiFetch<InterviewView>('/interviews', {
        method: 'POST',
        body: JSON.stringify({
          kind: newKind,
          studentId: newKind === 'INDIVIDUAL' ? newStudentId : null,
          groupId: newKind === 'GROUP' ? newGroupId : null,
          studentIds: members,
          diagnosisId: newDiagnosisId === '' ? null : newDiagnosisId,
          followUpId: newFollowUpId === '' ? null : Number(newFollowUpId),
          scheduledAt: newScheduledAt ? new Date(newScheduledAt).toISOString() : null,
          notes: newNotes.trim() || null,
        }),
      });
      setNewModalOpen(false);
      setNewStudentId(null);
      setNewStudentLabel('');
      setNewGroupId('');
      setNewDiagnosisId('');
      setNewFollowUpId('');
      setNewNotes('');
      setNewScheduledAt('');
      setMsg({ type: 'ok', text: `تم إنشاء المقابلة رقم ${created.number} بنجاح.` });
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إنشاء المقابلة.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleCancel = async () => {
    if (cancelTarget === null) return;
    try {
      await apiFetch(`/interviews/${cancelTarget}/cancel`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تم إلغاء المقابلة بنجاح.' });
      setCancelTarget(null);
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إلغاء المقابلة.',
      });
    }
  };

  const sorted = interviews;

  const columns: OdooListColumn<InterviewListItem>[] = [
    {
      key: 'formattedNumber',
      label: 'رقم المقابلة',
      sortable: true,
      render: (_val, item) => (
        <Link
          href={`/casework/interviews/${item.id}`}
          className="font-bold text-foreground hover:text-primary transition-colors"
        >
          {item.formattedNumber || `#${item.number}`}
        </Link>
      ),
    },
    {
      key: 'kind',
      label: 'النوع',
      sortable: true,
      render: (_val, item) => (
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
            item.kind === 'INDIVIDUAL'
              ? 'bg-blue-500/10 text-blue-700 border border-blue-500/20'
              : 'bg-purple-500/10 text-purple-700 border border-purple-500/20'
          }`}
        >
          {item.kind === 'INDIVIDUAL' ? 'فردية' : 'جماعية'}
        </span>
      ),
    },
    {
      key: 'student',
      label: 'المعني بالأمر',
      render: (_val, item) => (
        <span className="text-foreground">
          {item.kind === 'INDIVIDUAL'
            ? item.student?.fullName || 'غير محدد'
            : 'مجموعة تلاميذ'}
        </span>
      ),
    },
    {
      key: 'diagnosisSnapshot',
      label: 'التشخيص المحدد',
      render: (_val, item) =>
        item.diagnosisSnapshot ? (
          <div>
            <span className="font-medium text-foreground">
              {item.diagnosisSnapshot.titleAr}
            </span>
            <span className="block text-xs text-muted-foreground">
              {item.diagnosisSnapshot.categoryAr}
            </span>
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'conductedAt',
      label: 'التاريخ والوقت',
      sortable: true,
      render: (_val, item) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {item.conductedAt
            ? new Date(item.conductedAt).toLocaleDateString('ar-DZ')
            : item.scheduledAt
              ? `مبرمجة: ${new Date(item.scheduledAt).toLocaleDateString('ar-DZ')}`
              : new Date(item.createdAt).toLocaleDateString('ar-DZ')}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'الحالة والنتيجة',
      sortable: true,
      render: (_val, item) => (
        <div className="flex flex-col gap-1">
          <span
            className={`inline-flex w-fit items-center rounded-full px-2 py-0.5 text-xs font-medium ${
              item.status === 'DONE'
                ? 'bg-emerald-500/10 text-emerald-800 border border-emerald-500/20'
                : item.status === 'CANCELLED'
                  ? 'bg-muted text-muted-foreground'
                  : 'bg-amber-500/10 text-amber-800 border border-amber-500/20'
            }`}
          >
            {item.status === 'DONE'
              ? 'منجزة'
              : item.status === 'CANCELLED'
                ? 'ملغاة'
                : 'مبرمجة'}
          </span>
          {item.outcome && (
            <span className="text-xs text-muted-foreground">
              النتيجة:{' '}
              {item.outcome === 'RESOLVED'
                ? 'تم الحل'
                : item.outcome === 'CONTINUE'
                  ? 'متابعة'
                  : 'تحويل'}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, item) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/casework/interviews/${item.id}`}
            className="text-xs font-medium text-primary hover:underline"
          >
            فتح
          </Link>
          {item.status !== 'CANCELLED' && (
            <button
              type="button"
              onClick={() => setCancelTarget(Number(item.id))}
              className="text-xs font-medium text-destructive hover:underline"
            >
              إلغاء
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <ControlPanel
        breadcrumbs={[
          { label: 'المتابعة والإرشاد', href: '/casework/interviews' },
          { label: 'سجل المقابلات' },
        ]}
        title="سجل المقابلات"
        subtitle="إدارة وتتبع المقابلات الفردية والجماعية للتلاميذ"
        searchPlaceholder="بحث برقم المقابلة أو اسم التلميذ…"
        searchQuery={search}
        onSearchChange={setSearch}
        filterOptions={[
          { id: 'SCHEDULED', label: 'مبرمجة', active: statusFilter === 'SCHEDULED' },
          { id: 'DONE', label: 'منجزة', active: statusFilter === 'DONE' },
          { id: 'CANCELLED', label: 'ملغاة', active: statusFilter === 'CANCELLED' },
          { id: 'kind-INDIVIDUAL', label: 'مقابلات فردية', active: kindFilter === 'INDIVIDUAL' },
          { id: 'kind-GROUP', label: 'مقابلات جماعية', active: kindFilter === 'GROUP' },
        ]}
        onFilterToggle={(id) => {
          if (id.startsWith('kind-')) {
            const k = id.replace('kind-', '') as 'INDIVIDUAL' | 'GROUP';
            setKindFilter((prev) => (prev === k ? 'ALL' : k));
          } else {
            setStatusFilter((prev) => (prev === id ? 'ALL' : id));
          }
        }}
        groupByOptions={[
          { id: 'kind', label: 'النوع (فردية / جماعية)', active: groupByKind },
        ]}
        onGroupByToggle={(id) => {
          if (id === 'kind') setGroupByKind((prev) => !prev);
        }}
        activeFilters={[
          ...(statusFilter !== 'ALL'
            ? [
                {
                  id: statusFilter,
                  label:
                    statusFilter === 'SCHEDULED'
                      ? 'مبرمجة'
                      : statusFilter === 'DONE'
                        ? 'منجزة'
                        : 'ملغاة',
                },
              ]
            : []),
          ...(kindFilter !== 'ALL'
            ? [
                {
                  id: `kind-${kindFilter}`,
                  label: kindFilter === 'INDIVIDUAL' ? 'فردية' : 'جماعية',
                },
              ]
            : []),
        ]}
        onFilterRemove={(id) => {
          if (id.startsWith('kind-')) setKindFilter('ALL');
          else setStatusFilter('ALL');
        }}
        currentView={currentView}
        onViewChange={handleViewChange}
        availableViews={['kanban', 'list']}
        primaryAction={{
          label: '+ مقابلة جديدة',
          onClick: () => setNewModalOpen(true),
        }}
        secondaryActions={
          <div className="flex items-center gap-2">
            <Link
              href="/casework/follow-ups"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted transition-colors"
            >
              المتابعات
            </Link>
            <Link
              href="/casework/groups"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted transition-colors"
            >
              أفواج الإرشاد
            </Link>
          </div>
        }
      />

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

      <div className="flex items-center justify-end px-1">
        <span className="text-xs text-muted-foreground">
          إجمالي النتائج: <strong className="text-foreground">{sorted.length}</strong> مقابلة
        </span>
      </div>

      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">
          جاري تحميل المقابلات…
        </div>
      ) : sorted.length === 0 ? (
        <OdooEmptyState
          title="لا توجد مقابلات مسجلة"
          description="لا توجد مقابلات مسجلة تطابق معايير البحث."
          actionLabel="+ مقابلة جديدة"
          onAction={() => setNewModalOpen(true)}
        />
      ) : currentView === 'kanban' ? (
        <InterviewKanban
          items={sorted}
          onCancel={(id) => setCancelTarget(id)}
        />
      ) : (
        <OdooListView<InterviewListItem>
          columns={columns}
          data={sorted.map((item) => ({ ...item, id: String(item.id) }))}
          onSort={(key, direction) => {
            const field = key === 'formattedNumber' ? 'number' : key === 'conductedAt' ? 'date' : key;
            setSortBy(field);
            setSortOrder(direction);
          }}
          emptyMessage="لا توجد مقابلات مسجلة تطابق معايير البحث."
        />
      )}

      {/* Cancel Confirmation */}
      <OdooConfirmDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        variant="danger"
        title="تأكيد إلغاء المقابلة"
        description="هل أنت متأكد من رغبتك في إلغاء هذه المقابلة؟"
        confirmLabel="تأكيد الإلغاء"
        onConfirm={handleCancel}
      />

      {/* New Interview Modal */}
      {newModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-lg font-bold text-foreground">برمجة مقابلة جديدة</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  سيتم توليد الرقم الترتيبي السنوي للمقابلة تلقائياً.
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

            <form onSubmit={handleCreate} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
                <OdooGroup title="نوع المقابلة" colSpan={1}>
                <OdooRadioGroup
                  orientation="horizontal"
                  options={[
                    { value: 'INDIVIDUAL', label: 'فردية (تلميذ واحد)' },
                    { value: 'GROUP', label: 'جماعية (فوج تلاميذ)' },
                  ]}
                  value={newKind}
                  onChange={(val) => {
                    setNewKind(val as 'INDIVIDUAL' | 'GROUP');
                    setNewFollowUpId('');
                  }}
                />
              </OdooGroup>

              {followUps.length > 0 && (
                <>
                  <OdooSeparator />
                  <OdooGroup title="المتابعة (اختياري)" colSpan={1}>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-foreground">ربط بمتابعة قائمة</label>
                      <OdooSelection
                        value={newFollowUpId === '' ? '' : String(newFollowUpId)}
                        onChange={(val) => handleFollowUpChange(val === '' ? '' : Number(val))}
                        placeholder="— اختر المتابعة (اختياري) —"
                        options={[
                          { value: '', label: '— بدون متابعة (مقابلة مستقلة) —' },
                          ...followUps
                            .filter((fu) => fu.kind === newKind)
                            .map((fu) => ({
                              value: String(fu.id),
                              label: `المتابعة رقم ${fu.number}${fu.studentName ? ` — ${fu.studentName}` : fu.groupName ? ` — ${fu.groupName}` : ''}`,
                            })),
                        ]}
                      />
                    </div>
                  </OdooGroup>
                </>
              )}

              <OdooSeparator />

              <OdooGroup title="الطرف المستفيد" colSpan={1}>
                {newKind === 'INDIVIDUAL' ? (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">التلميذ المعني</label>
                    <OdooMany2One
                      value={newStudentId ? String(newStudentId) : null}
                      onChange={(id) => {
                        setNewStudentId(id ? Number(id) : null);
                        if (!id) setNewStudentLabel('');
                      }}
                      search={searchStudents}
                      placeholder="ابحث بالاسم أو القسم أو اختر من القائمة..."
                      initialLabel={newStudentLabel}
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">الفوج</label>
                    <OdooSelection
                      value={newGroupId === '' ? '' : String(newGroupId)}
                      onChange={(val) => setNewGroupId(val === '' ? '' : Number(val))}
                      placeholder="— اختر الفوج —"
                      options={groups.map((g) => ({
                        value: String(g.id),
                        label: `${g.nameAr} (${g.membersCount} تلاميذ)`,
                      }))}
                    />
                    {groups.length === 0 && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        لا توجد أفواج بعد: أنشئ فوجًا من{' '}
                        <Link href="/casework/groups" className="underline text-primary">
                          صفحة الأفواج
                        </Link>
                        .
                      </p>
                    )}
                  </div>
                )}
              </OdooGroup>

              <OdooSeparator />

              <OdooGroup title="التفاصيل والبرمجة" colSpan={1}>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">التشخيص (اختياري)</label>
                  <OdooSelection
                    value={newDiagnosisId === '' ? '' : String(newDiagnosisId)}
                    onChange={(val) => setNewDiagnosisId(val === '' ? '' : Number(val))}
                    placeholder="— بلا تشخيص —"
                    options={diagnoses.map((d) => ({
                      value: String(d.id),
                      label: `${d.categoryAr} — ${d.titleAr}`,
                    }))}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">
                    تاريخ وتوقيت البرمجة (اختياري)
                  </label>
                  <OdooInput
                    type="datetime-local"
                    value={newScheduledAt}
                    onChange={(e) => setNewScheduledAt(e.target.value)}
                    onClear={() => setNewScheduledAt('')}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">
                    ملاحظات أو هدف الجلسة
                  </label>
                  <OdooTextarea
                    rows={3}
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    onClear={() => setNewNotes('')}
                    placeholder="موضوع أو سبب برمجة المقابلة..."
                  />
                </div>
              </OdooGroup>
            </div>

            <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
              >
                {creating ? 'جاري الحفظ…' : 'إنشاء المقابلة'}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}
    </div>
  );
}
