'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, Edit3, Layers, ListChecks, Plus, Users } from 'lucide-react';
import type { GroupRow } from '@oriachad/shared';
import { ListPage, type ListPageColumn, type ListPageGroup } from '@/components/list-page';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { groupsService } from '@/services/groups.service';
import { GroupCreateModal } from './components/GroupCreateModal';

const PAGE_SIZE = 24;

const SOURCE_AR: Record<GroupRow['source'], string> = {
  CLASS: 'من قسم',
  LIST: 'قائمة مخصصة',
  DIAGNOSIS: 'من تشخيص',
  ANALYSIS: 'من تحليل',
};

const QUICK_FILTERS = [
  { id: 'ALL', label: 'الكل' },
  { id: 'CLASS', label: 'من قسم' },
  { id: 'DIAGNOSIS', label: 'من تشخيص' },
  { id: 'LIST', label: 'اختيار مخصص' },
] as const;

const SORT_OPTIONS = [
  { value: 'id:desc', label: 'الأحدث أولاً' },
  { value: 'nameAr:asc', label: 'الاسم (أ-ي)' },
  { value: 'membersCount:desc', label: 'عدد التلاميذ' },
] as const;

export default function GroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [currentView, setCurrentView] = useState<OdooViewType>('kanban');
  const [search, setSearch] = useState('');
  const [targetKindFilter, setTargetKindFilter] = useState<'ALL' | 'CLASS' | 'DIAGNOSIS' | 'LIST'>('ALL');
  const [sortBy, setSortBy] = useState<string>('id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [groupBySource, setGroupBySource] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const timer = setTimeout(() => {
      groupsService
        .list({
          limit: 100,
          q: search,
          source: targetKindFilter === 'ALL' ? undefined : targetKindFilter,
          sortBy,
          sortOrder,
        })
        .then((res) => setGroups(res.items))
        .catch((e: unknown) => setError(e instanceof Error ? e.message : 'فشل التحميل.'))
        .finally(() => setLoading(false));
    }, search.trim() ? 300 : 0);
    return () => clearTimeout(timer);
  }, [search, targetKindFilter, sortBy, sortOrder]);

  useEffect(() => {
    setPage(1);
  }, [search, targetKindFilter, sortBy, sortOrder]);

  const paginatedGroups = useMemo(() => {
    if (groupBySource) return groups;
    const start = (page - 1) * PAGE_SIZE;
    return groups.slice(start, start + PAGE_SIZE);
  }, [groups, page, groupBySource]);

  const groupedBySource = useMemo<ListPageGroup<GroupRow>[] | undefined>(() => {
    if (!groupBySource) return undefined;
    const map = new Map<GroupRow['source'], GroupRow[]>();
    for (const g of groups) {
      const list = map.get(g.source) ?? [];
      list.push(g);
      map.set(g.source, list);
    }
    return Array.from(map.entries()).map(([source, items]) => ({
      key: source,
      label: SOURCE_AR[source] ?? source,
      items,
    }));
  }, [groupBySource, groups]);

  const totalMembers = useMemo(
    () => groups.reduce((acc, g) => acc + g.membersCount, 0),
    [groups],
  );
  const fromClassCount = groups.filter((g) => g.source === 'CLASS').length;
  const fromDiagCount = groups.filter((g) => g.source === 'DIAGNOSIS').length;

  const columns: ListPageColumn<GroupRow>[] = [
    {
      key: 'nameAr',
      label: 'اسم الفوج',
      sortable: true,
      render: (item) => (
        <Link
          href={`/casework/groups/${item.id}`}
          className="font-bold text-slate-900 hover:text-blue-600 transition-colors"
        >
          {item.nameAr}
        </Link>
      ),
    },
    {
      key: 'source',
      label: 'المصدر',
      sortable: true,
      render: (item) => (
        <span className="inline-block rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
          {SOURCE_AR[item.source]}
        </span>
      ),
    },
    {
      key: 'membersCount',
      label: 'عدد التلاميذ',
      sortable: true,
      render: (item) => (
        <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-800">
          {item.membersCount}
        </span>
      ),
    },
    {
      key: 'sessionsCount',
      label: 'الحصص المنجزة',
      sortable: true,
      render: (item) => (
        <span className="text-xs font-medium tabular-nums text-slate-500">
          {item.sessionsCount} حصة
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      render: (item) => (
        <ListPage.RowActions
          primary={{
            label: 'فتح الفوج',
            href: `/casework/groups/${item.id}`,
            icon: <Edit3 className="size-3 text-slate-400" />,
          }}
        />
      ),
    },
  ];

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'المتابعة والإرشاد' }, { label: 'أفواج الإرشاد' }]}
        title="أفواج الإرشاد"
        subtitle="إنشاء وإدارة مجموعات التلاميذ للتوجيه والإرشاد المتخصص"
        actions={
          <>
            <Link
              href="/casework/interviews"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
            >
              المقابلات
            </Link>
            <Link
              href="/casework/follow-ups"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
            >
              المتابعات
            </Link>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
            >
              <Plus className="size-3.5" />
              فوج جديد
            </button>
          </>
        }
      />

      <ListPage.Alert
        message={error ? { type: 'err', text: error } : null}
        onDismiss={() => setError(null)}
      />

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="إجمالي الأفواج"
          value={groups.length}
          loading={loading}
          tone="slate"
          active={targetKindFilter === 'ALL'}
          onClick={() => setTargetKindFilter('ALL')}
          icon={<Layers className="size-4" />}
        />
        <ListPage.KpiCard
          label="إجمالي التلاميذ"
          value={totalMembers}
          loading={loading}
          tone="sky"
          icon={<Users className="size-4" />}
        />
        <ListPage.KpiCard
          label="من قسم"
          value={fromClassCount}
          loading={loading}
          tone="amber"
          active={targetKindFilter === 'CLASS'}
          onClick={() => setTargetKindFilter(targetKindFilter === 'CLASS' ? 'ALL' : 'CLASS')}
          icon={<BookOpen className="size-4" />}
        />
        <ListPage.KpiCard
          label="من تشخيص"
          value={fromDiagCount}
          loading={loading}
          tone="emerald"
          active={targetKindFilter === 'DIAGNOSIS'}
          onClick={() =>
            setTargetKindFilter(targetKindFilter === 'DIAGNOSIS' ? 'ALL' : 'DIAGNOSIS')
          }
          icon={<ListChecks className="size-4" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="بحث باسم الفوج الإرشادي…"
          quickFilters={QUICK_FILTERS}
          activeQuickFilter={targetKindFilter}
          onQuickFilterChange={(id) =>
            setTargetKindFilter(id as 'ALL' | 'CLASS' | 'DIAGNOSIS' | 'LIST')
          }
          groupByToggle={{
            label: 'تجميع حسب المصدر',
            active: groupBySource,
            onToggle: () => setGroupBySource((prev) => !prev),
          }}
          sortOptions={SORT_OPTIONS}
          sortValue={`${sortBy}:${sortOrder}`}
          onSortChange={(val) => {
            const [field, dir] = val.split(':') as [string, 'asc' | 'desc'];
            setSortBy(field);
            setSortOrder(dir);
          }}
          viewMode={currentView}
          onViewModeChange={setCurrentView}
          availableViews={['kanban', 'list']}
        />

        {currentView === 'list' ? (
          <ListPage.Table
            columns={columns}
            items={paginatedGroups}
            groups={groupedBySource}
            getRowKey={(g) => g.id}
            loading={loading}
            error={error}
            loadingMessage="جاري تحميل الأفواج…"
            emptyMessage="لا توجد أفواج مطابقة لشروط البحث."
            emptyDescription="أنشئ فوجًا جديدًا لتجميع التلاميذ حسب القسم أو التشخيص أو قائمة مخصصة."
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(key, direction) => {
              setSortBy(key);
              setSortOrder(direction);
            }}
          />
        ) : (
          <ListPage.Kanban
            items={paginatedGroups}
            groups={groupedBySource}
            getItemKey={(g) => g.id}
            loading={loading}
            error={error}
            loadingMessage="جاري تحميل الأفواج…"
            emptyMessage="لا توجد أفواج مطابقة لشروط البحث."
            emptyDescription="أنشئ فوجًا جديدًا لتجميع التلاميذ حسب القسم أو التشخيص أو قائمة مخصصة."
            renderCard={(g) => (
              <Link
                href={`/casework/groups/${g.id}`}
                className="block p-4 border border-slate-200/80 rounded-xl bg-white hover:border-slate-400 transition-colors shadow-2xs"
              >
                <div className="font-semibold text-slate-900">{g.nameAr}</div>
                <div className="text-xs text-slate-500 mt-1.5 flex items-center gap-2">
                  <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                    {SOURCE_AR[g.source]}
                  </span>
                  <span>·</span>
                  <span>{g.membersCount} تلميذ</span>
                  <span>·</span>
                  <span>{g.sessionsCount} حصة</span>
                </div>
              </Link>
            )}
          />
        )}

        {!groupBySource && (
          <ListPage.Pagination
            page={page}
            limit={PAGE_SIZE}
            total={groups.length}
            onPageChange={setPage}
          />
        )}
      </ListPage.Card>

      <GroupCreateModal
        open={creating}
        onClose={() => setCreating(false)}
        onSuccess={(group) => router.push(`/casework/groups/${group.id}`)}
        onError={setError}
      />
    </ListPage>
  );
}
