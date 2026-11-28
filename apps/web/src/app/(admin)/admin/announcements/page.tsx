'use client';

import { type AdminAnnouncementView, AnnouncementKind } from '@oriachad/shared';
import { CheckCircle2, Eye, Megaphone, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ANNOUNCEMENT_KIND_META,
  ANNOUNCEMENT_PLAN_LABELS,
} from '@/components/announcements/announcement-meta';
import { ListPage, type ListPageColumn } from '@/components/list-page';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { Button } from '@/components/ui/button';
import { announcementsService } from '@/services/announcements.service';
import { AnnouncementFormModal } from './AnnouncementFormModal';

type KindFilter = 'ALL' | AnnouncementKind;

const KIND_QUICK_FILTERS: { id: KindFilter; label: string }[] = [
  { id: 'ALL', label: 'الكل' },
  { id: AnnouncementKind.FEATURE, label: 'مزايا جديدة' },
  { id: AnnouncementKind.VERSION, label: 'تحديثات' },
  { id: AnnouncementKind.BUGFIX, label: 'إصلاحات' },
  { id: AnnouncementKind.AD, label: 'إعلانات' },
];

function statusBadge(item: AdminAnnouncementView): { text: string; className: string } {
  if (!item.isActive) {
    return { text: 'معطّل', className: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
  const now = Date.now();
  if (item.startsAt && new Date(item.startsAt).getTime() > now) {
    return { text: 'مجدول', className: 'bg-blue-50 text-blue-800 border-blue-200' };
  }
  if (item.endsAt && new Date(item.endsAt).getTime() < now) {
    return { text: 'منتهي', className: 'bg-rose-50 text-rose-800 border-rose-200' };
  }
  return { text: 'نشط', className: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
}

export default function AdminAnnouncementsPage() {
  const [items, setItems] = useState<AdminAnnouncementView[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<KindFilter>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminAnnouncementView | null>(null);
  const [toDelete, setToDelete] = useState<AdminAnnouncementView | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    announcementsService
      .adminList()
      .then(setItems)
      .catch((e: unknown) =>
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل تحميل الإعلانات.' }),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await announcementsService.adminDelete(toDelete.id);
      setToDelete(null);
      setMsg({ type: 'ok', text: 'تم حذف الإعلان بنجاح.' });
      load();
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشل حذف الإعلان.' });
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (kindFilter !== 'ALL' && item.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        item.titleAr.toLowerCase().includes(q) ||
        (item.versionTag?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, kindFilter, search]);

  const stats = useMemo(() => {
    const activeCount = items.filter((i) => statusBadge(i).text === 'نشط').length;
    const adsCount = items.filter((i) => i.kind === AnnouncementKind.AD).length;
    const totalReads = items.reduce((sum, i) => sum + i.readCount, 0);
    return { total: items.length, activeCount, adsCount, totalReads };
  }, [items]);

  const columns: ListPageColumn<AdminAnnouncementView>[] = [
    {
      key: 'titleAr',
      label: 'العنوان',
      render: (item) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-900">{item.titleAr}</span>
          {item.versionTag && (
            <span
              dir="ltr"
              className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-mono text-slate-700"
            >
              {item.versionTag}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'kind',
      label: 'النوع',
      render: (item) => {
        const meta = ANNOUNCEMENT_KIND_META[item.kind];
        return (
          <span
            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
          >
            {meta.labelAr}
          </span>
        );
      },
    },
    {
      key: 'targetPlan',
      label: 'الاستهداف',
      render: (item) => (
        <span className="text-xs font-medium text-slate-600">
          {ANNOUNCEMENT_PLAN_LABELS[item.targetPlan]}
        </span>
      ),
    },
    {
      key: 'isActive',
      label: 'الحالة',
      render: (item) => {
        const st = statusBadge(item);
        return (
          <span
            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${st.className}`}
          >
            {st.text}
          </span>
        );
      },
    },
    {
      key: 'readCount',
      label: 'القراءات',
      render: (item) => (
        <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-slate-700">
          <Eye className="size-3.5 text-slate-400" aria-hidden="true" />
          {item.readCount}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (item) => (
        <ListPage.RowActions
          primary={{
            label: 'تعديل',
            icon: <Pencil className="size-3.5" aria-hidden="true" />,
            onClick: () => {
              setEditing(item);
              setModalOpen(true);
            },
          }}
          menuItems={[
            {
              label: 'حذف',
              icon: <Trash2 className="size-3.5" aria-hidden="true" />,
              variant: 'danger',
              onClick: () => setToDelete(item),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <ListPage>
      <ListPage.Header
        title="الإعلانات والتحديثات"
        subtitle="نشر إعلانات وتحديثات التطبيق والمزايا الجديدة في نافذة منبثقة للمستشارين"
        breadcrumbs={[{ label: 'الإدارة', href: '/admin' }, { label: 'الإعلانات والتحديثات' }]}
        actions={
          <Button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="gap-1.5 rounded-xl"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>إعلان جديد</span>
          </Button>
        }
      />

      <ListPage.Alert message={msg} onDismiss={() => setMsg(null)} />

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="إجمالي الإعلانات"
          value={stats.total}
          loading={loading}
          active={kindFilter === 'ALL'}
          onClick={() => setKindFilter('ALL')}
          icon={<Sparkles className="size-4" />}
        />
        <ListPage.KpiCard
          label="نشط حالياً"
          value={stats.activeCount}
          loading={loading}
          tone="emerald"
          icon={<CheckCircle2 className="size-4" />}
        />
        <ListPage.KpiCard
          label="إعلانات وعروض"
          value={stats.adsCount}
          loading={loading}
          tone="amber"
          active={kindFilter === AnnouncementKind.AD}
          onClick={() => setKindFilter(AnnouncementKind.AD)}
          icon={<Megaphone className="size-4" />}
        />
        <ListPage.KpiCard
          label="إجمالي القراءات"
          value={stats.totalReads}
          loading={loading}
          icon={<Eye className="size-4" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="بحث بالعنوان أو رقم الإصدار…"
          quickFilters={KIND_QUICK_FILTERS}
          activeQuickFilter={kindFilter}
          onQuickFilterChange={(id) => setKindFilter(id as KindFilter)}
        />

        <ListPage.Table
          columns={columns}
          items={filteredItems}
          getRowKey={(item) => item.id}
          loading={loading}
          loadingMessage="جاري تحميل الإعلانات…"
          emptyMessage="لا توجد إعلانات أو تحديثات مطابقة."
        />
      </ListPage.Card>

      <AnnouncementFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        announcement={editing}
        onSuccess={() => {
          setMsg({ type: 'ok', text: 'تم حفظ الإعلان بنجاح.' });
          load();
        }}
        onError={(text) => setMsg({ type: 'err', text })}
      />

      <OdooConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
        variant="danger"
        title="حذف الإعلان"
        description={toDelete ? `هل أنت متأكد من حذف "${toDelete.titleAr}"؟` : ''}
        confirmLabel="حذف"
        onConfirm={handleDelete}
      />
    </ListPage>
  );
}
