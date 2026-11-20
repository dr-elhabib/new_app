'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  type ClassRow,
  type DiagnosisView,
  type GroupRow,
  type GroupView,
  type StudentRow,
  formatClassCodeAr,
} from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { OdooEmptyState } from '@/components/odoo/inputs';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { apiFetch } from '@/lib/api';

const SOURCE_AR: Record<GroupRow['source'], string> = {
  CLASS: 'من قسم',
  LIST: 'قائمة مخصصة',
  DIAGNOSIS: 'من تشخيص',
  ANALYSIS: 'من تحليل',
};

type Mode = 'CLASS' | 'LIST' | 'DIAGNOSIS';

type GroupListItem = Omit<GroupRow, 'id'> & { id: string };

export default function GroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [currentView, setCurrentView] = useState<OdooViewType>('kanban');
  const [search, setSearch] = useState('');
  const [targetKindFilter, setTargetKindFilter] = useState<'ALL' | 'CLASS' | 'DIAGNOSIS' | 'LIST'>('ALL');
  const [groupByTargetKind, setGroupByTargetKind] = useState(false);
  const [sortBy, setSortBy] = useState<string>('id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [mode, setMode] = useState<Mode>('CLASS');
  const [nameAr, setNameAr] = useState('');
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [studentsList, setStudentsList] = useState<StudentRow[]>([]);
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [classIds, setClassIds] = useState<number[]>([]);
  const [studentIds, setStudentIds] = useState<number[]>([]);
  const [diagnosisId, setDiagnosisId] = useState<number | ''>('');
  const [q, setQ] = useState('');

  useEffect(() => {
    const qs = new URLSearchParams();
    qs.set('limit', '50');
    if (search.trim()) qs.set('q', search.trim());
    if (targetKindFilter !== 'ALL') qs.set('source', targetKindFilter);
    qs.set('sortBy', groupByTargetKind ? 'source' : sortBy);
    qs.set('sortOrder', sortOrder);

    const timer = setTimeout(() => {
      apiFetch<{ items: GroupRow[]; total: number }>(`/groups?${qs}`)
        .then((res) => setGroups(res.items))
        .catch((e: unknown) => setError(e instanceof Error ? e.message : 'فشل التحميل.'));
    }, search.trim() ? 300 : 0);
    return () => clearTimeout(timer);
  }, [search, targetKindFilter, sortBy, sortOrder, groupByTargetKind]);

  useEffect(() => {
    if (!creating) return;
    if (mode === 'CLASS')
      apiFetch<ClassRow[]>('/classes')
        .then(setClasses)
        .catch(() => undefined);
    if (mode === 'DIAGNOSIS')
      apiFetch<DiagnosisView[]>('/diagnoses')
        .then(setDiagnoses)
        .catch(() => undefined);
    if (mode === 'LIST') {
      apiFetch<{ items: StudentRow[] }>(
        `/students?status=ACTIVE&limit=50${q ? `&q=${encodeURIComponent(q)}` : ''}`,
      )
        .then((r) => setStudentsList(r.items))
        .catch(() => undefined);
    }
  }, [creating, mode, q]);

  const toggle = (list: number[], set: (v: number[]) => void, id: number) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body =
      mode === 'CLASS'
        ? { source: mode, nameAr, classIds }
        : mode === 'LIST'
          ? { source: mode, nameAr, studentIds }
          : { source: mode, nameAr, diagnosisId };
    try {
      const g = await apiFetch<GroupView>('/groups', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setCreating(false);
      router.push(`/casework/groups/${g.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر إنشاء الفوج.');
    }
  };

  const columns: OdooListColumn<GroupListItem>[] = [
    {
      key: 'nameAr',
      label: 'اسم الفوج',
      sortable: true,
      render: (_val, item) => (
        <Link
          href={`/casework/groups/${item.id}`}
          className="font-bold text-foreground hover:text-primary transition-colors"
        >
          {item.nameAr}
        </Link>
      ),
    },
    {
      key: 'source',
      label: 'المصدر',
      sortable: true,
      render: (_val, item) => (
        <span className="inline-block rounded-md bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
          {SOURCE_AR[item.source]}
        </span>
      ),
    },
    {
      key: 'membersCount',
      label: 'عدد التلاميذ',
      sortable: true,
      render: (_val, item) => (
        <span className="inline-block rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold tabular-nums text-secondary-foreground">
          {item.membersCount}
        </span>
      ),
    },
    {
      key: 'sessionsCount',
      label: 'الحصص المنجزة',
      sortable: true,
      render: (_val, item) => (
        <span className="text-xs font-medium tabular-nums text-muted-foreground">
          {item.sessionsCount} حصة
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, item) => (
        <Link
          href={`/casework/groups/${item.id}`}
          className="text-xs font-medium text-primary hover:underline"
        >
          فتح الفوج ←
        </Link>
      ),
    },
  ];

  const sortedGroups = groups;

  return (
    <div className="space-y-4">
      <h1 className="sr-only">أفواج الإرشاد</h1>
      <ControlPanel
        breadcrumbs={[
          { label: 'المتابعة والإرشاد', href: '/casework/groups' },
          { label: 'أفواج الإرشاد' },
        ]}
        title="أفواج الإرشاد"
        subtitle="إنشاء وإدارة مجموعات التلاميذ للتوجيه والإرشاد المتخصص"
        searchPlaceholder="بحث باسم الفوج الإرشادي…"
        searchQuery={search}
        onSearchChange={setSearch}
        filterOptions={[
          { id: 'source-CLASS', label: 'من قسم', active: targetKindFilter === 'CLASS' },
          { id: 'source-DIAGNOSIS', label: 'من تشخيص', active: targetKindFilter === 'DIAGNOSIS' },
          { id: 'source-LIST', label: 'اختيار مخصص', active: targetKindFilter === 'LIST' },
        ]}
        onFilterToggle={(id) => {
          const src = id.replace('source-', '') as 'CLASS' | 'DIAGNOSIS' | 'LIST';
          setTargetKindFilter((prev) => (prev === src ? 'ALL' : src));
        }}
        groupByOptions={[
          { id: 'source', label: 'طريقة التحديد', active: groupByTargetKind },
        ]}
        onGroupByToggle={(id) => {
          if (id === 'source') setGroupByTargetKind((prev) => !prev);
        }}
        activeFilters={
          targetKindFilter !== 'ALL'
            ? [
                {
                  id: `source-${targetKindFilter}`,
                  label: SOURCE_AR[targetKindFilter] || targetKindFilter,
                },
              ]
            : []
        }
        onFilterRemove={() => setTargetKindFilter('ALL')}
        currentView={currentView}
        onViewChange={setCurrentView}
        availableViews={['kanban', 'list']}
        primaryAction={{
          label: '+ فوج جديد',
          onClick: () => setCreating(true),
        }}
        secondaryActions={
          <div className="flex items-center gap-2">
            <Link
              href="/casework/interviews"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted transition-colors"
            >
              المقابلات
            </Link>
            <Link
              href="/casework/follow-ups"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted transition-colors"
            >
              المتابعات
            </Link>
          </div>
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

      {/* New Group Modal */}
      {creating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-foreground">إنشاء فوج إرشاد جديد</h2>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <form onSubmit={submit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    اسم الفوج
                  </label>
                  <input
                    required
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    placeholder="مثال: فوج المتأخرين دراسياً في مادة الرياضيات"
                    className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    طريقة تحديد أعضاء الفوج
                  </label>
                  <div className="flex bg-muted/60 p-1 rounded-lg border border-border w-fit" role="tablist">
                    {(['CLASS', 'LIST', 'DIAGNOSIS'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        role="tab"
                        aria-selected={mode === m}
                        onClick={() => setMode(m)}
                        className={`px-3 py-1.5 text-xs rounded-md font-medium transition-colors ${
                          mode === m
                            ? 'bg-background shadow-xs text-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {m === 'CLASS' ? 'من قسم' : m === 'LIST' ? 'اختيار التلاميذ' : 'من تشخيص'}
                      </button>
                    ))}
                  </div>
                </div>

                {mode === 'CLASS' && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">اختر الأقسام</label>
                    <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-2 border border-border rounded-lg bg-background">
                      {classes.map((c) => (
                        <label
                          key={c.id}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 border border-border rounded-md text-xs bg-card hover:bg-muted/40 transition-colors cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={classIds.includes(c.id)}
                            onChange={() => toggle(classIds, setClassIds, c.id)}
                            className="rounded"
                          />
                          {formatClassCodeAr(c.code)}
                        </label>
                      ))}
                      {classes.length === 0 && (
                        <p className="text-xs text-muted-foreground">لا توجد أقسام مسجلة.</p>
                      )}
                    </div>
                  </div>
                )}

                {mode === 'LIST' && (
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-foreground">
                      بحث وتحديد التلاميذ
                    </label>
                    <input
                      placeholder="بحث باسم التلميذ…"
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <div className="max-h-56 overflow-y-auto border border-border rounded-lg divide-y divide-border bg-background">
                      {studentsList.map((s) => (
                        <label
                          key={s.id}
                          className="flex items-center gap-2 p-2.5 text-xs hover:bg-muted/40 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={studentIds.includes(s.id)}
                            onChange={() => toggle(studentIds, setStudentIds, s.id)}
                            className="rounded"
                          />
                          <span className="font-medium text-foreground">{s.fullName}</span>
                          {s.classCode && (
                            <span className="text-muted-foreground">· {formatClassCodeAr(s.classCode)}</span>
                          )}
                        </label>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">{studentIds.length} تلميذ محدد</p>
                  </div>
                )}

                {mode === 'DIAGNOSIS' && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">
                      التشخيص (التلاميذ الذين آخر مقابلة منجزة لهم هذا العام بهذا التشخيص)
                    </label>
                    <select
                      required
                      value={diagnosisId}
                      onChange={(e) => setDiagnosisId(Number(e.target.value) || '')}
                      className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      <option value="">— اختر التشخيص —</option>
                      {diagnoses.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.categoryAr} — {d.titleAr}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="rounded-md border border-input bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
                >
                  إنشاء الفوج
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {groups.length === 0 ? (
        <OdooEmptyState
          title="لا توجد أفواج بعد"
          description="أنشئ فوجًا جديدًا لتجميع التلاميذ حسب القسم أو التشخيص أو قائمة مخصصة."
          actionLabel="+ فوج جديد"
          onAction={() => setCreating(true)}
        />
      ) : sortedGroups.length === 0 ? (
        <OdooEmptyState
          title="لا توجد نتائج مطابقة لبحثك."
          description="حاول تعديل شروط البحث أو الفلاتر المحددة."
        />
      ) : currentView === 'list' ? (
        <OdooListView<GroupListItem>
          columns={columns}
          data={sortedGroups.map((g) => ({ ...g, id: String(g.id) }))}
          onSort={(key, direction) => {
            const field = key === 'name' ? 'nameAr' : key;
            setSortBy(field);
            setSortOrder(direction);
          }}
          emptyMessage="لا توجد أفواج مسجلة."
        />
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sortedGroups.map((g) => (
            <li key={g.id}>
              <Link
                href={`/casework/groups/${g.id}`}
                className="block p-4 border border-border rounded-xl bg-card hover:border-primary/50 transition-colors shadow-2xs"
              >
                <div className="font-semibold text-foreground">{g.nameAr}</div>
                <div className="text-xs text-muted-foreground mt-1.5 flex items-center gap-2">
                  <span className="inline-block rounded bg-muted px-1.5 py-0.5 font-medium">
                    {SOURCE_AR[g.source]}
                  </span>
                  <span>·</span>
                  <span>{g.membersCount} تلميذ</span>
                  <span>·</span>
                  <span>{g.sessionsCount} حصة</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
