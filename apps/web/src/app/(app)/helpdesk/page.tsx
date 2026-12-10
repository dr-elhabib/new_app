'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  type HelpdeskReportListItemView,
  HelpdeskReportStatus,
} from '@oriachad/shared';
import { CheckCircle2, ChevronLeft, Clock, Inbox } from 'lucide-react';
import { ReportProblemButton } from '@/components/helpdesk/ReportProblemButton';
import { StatusBadge } from '@/components/helpdesk/StatusBadge';
import {
  ListPage,
  type ListPageColumn,
  type QuickFilterOption,
} from '@/components/list-page';
import { usePolling } from '@/hooks/use-polling';
import { formatDayAr } from '@/lib/dashboard-format';
import { useSession } from '@/lib/session';
import { cn } from '@/lib/utils';
import { helpdeskService } from '@/services/helpdesk.service';

export default function HelpdeskReportsPage() {
  const router = useRouter();
  const { session } = useSession();
  const [archived, setArchived] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SOLVED'>('ALL');
  const [q, setQ] = useState('');
  const [items, setItems] = useState<HelpdeskReportListItemView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (showLoading: boolean) => {
      if (showLoading) setLoading(true);
      try {
        const res = await helpdeskService.listReports(archived);
        setItems(res.items);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذّر تحميل البلاغات.');
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [archived],
  );

  useEffect(() => {
    void load(true);
  }, [load]);

  usePolling(() => load(false), 30000, true);

  const counts = useMemo(() => {
    let active = 0;
    let solved = 0;
    for (const item of items) {
      if (item.status === HelpdeskReportStatus.SOLVED) solved++;
      else active++;
    }
    return { total: items.length, active, solved };
  }, [items]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter === 'ACTIVE' && item.status === HelpdeskReportStatus.SOLVED) {
        return false;
      }
      if (statusFilter === 'SOLVED' && item.status !== HelpdeskReportStatus.SOLVED) {
        return false;
      }
      if (!query) return true;
      return (
        item.subject.toLowerCase().includes(query) ||
        String(item.id).includes(query)
      );
    });
  }, [items, statusFilter, q]);

  const quickFilters: QuickFilterOption[] = [
    { id: 'ALL', label: 'الكل', count: counts.total },
    { id: 'ACTIVE', label: 'مفتوح', count: counts.active },
    { id: 'SOLVED', label: 'محلول', count: counts.solved },
  ];

  const columns: ListPageColumn<HelpdeskReportListItemView>[] = [
    {
      key: 'subject',
      label: 'البلاغ',
      render: (item) => {
        const isSolved = item.status === HelpdeskReportStatus.SOLVED;
        return (
          <div className="flex items-start gap-3 min-w-0">
            <span
              className={cn(
                'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border',
                isSolved
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-600'
                  : 'border-amber-200 bg-amber-50 text-amber-600',
              )}
            >
              {isSolved ? (
                <CheckCircle2 className="size-4" aria-hidden="true" />
              ) : (
                <Clock className="size-4" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                  #{item.id}
                </span>
                <span className="truncate font-bold text-foreground">{item.subject}</span>
                {item.unread && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                    رد جديد
                  </span>
                )}
              </div>
              {item.route && (
                <p className="font-mono text-[11px] text-muted-foreground" dir="ltr">
                  {item.route}
                </p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'lastMessageAt',
      label: 'آخر نشاط',
      render: (item) => (
        <span className="text-xs text-muted-foreground">
          {formatDayAr(item.lastMessageAt.slice(0, 10))}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'الحالة',
      render: (item) => <StatusBadge status={item.status} archived={item.archived} />,
    },
    {
      key: 'actions',
      label: 'إجراءات',
      headerClassName: 'text-end',
      cellClassName: 'text-end',
      render: (item) => (
        <Link
          href={`/helpdesk/${item.id}`}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-muted/60"
        >
          <span>عرض</span>
          <ChevronLeft className="size-3.5" aria-hidden="true" />
        </Link>
      ),
    },
  ];

  return (
    <ListPage className="mx-auto max-w-6xl">
      <ListPage.Header
        breadcrumbs={[{ label: 'الدعم والمساعدة' }, { label: 'بلاغاتي' }]}
        title="بلاغاتي"
        subtitle="تابع حالة البلاغات التقنية والاستفسارات التي أرسلتها لفريق دعم أورٌاشاد"
        actions={
          session ? <ReportProblemButton session={session} variant="primary" /> : null
        }
      />

      <ListPage.KpiRow columns={3}>
        <ListPage.KpiCard
          label={archived ? 'البلاغات المؤرشفة' : 'البلاغات الجارية'}
          value={counts.total}
          tone="slate"
          active={statusFilter === 'ALL'}
          loading={loading}
          onClick={() => setStatusFilter('ALL')}
          icon={<Inbox className="size-4" aria-hidden="true" />}
        />
        <ListPage.KpiCard
          label="مفتوحة وقيد المتابعة"
          value={counts.active}
          tone="amber"
          active={statusFilter === 'ACTIVE'}
          loading={loading}
          onClick={() => setStatusFilter('ACTIVE')}
          icon={<Clock className="size-4" aria-hidden="true" />}
        />
        <ListPage.KpiCard
          label="بلاغات تم حلها"
          value={counts.solved}
          tone="emerald"
          active={statusFilter === 'SOLVED'}
          loading={loading}
          onClick={() => setStatusFilter('SOLVED')}
          icon={<CheckCircle2 className="size-4" aria-hidden="true" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="ابحث في عنوان أو رقم البلاغ…"
          quickFilters={quickFilters}
          activeQuickFilter={statusFilter}
          onQuickFilterChange={(id) =>
            setStatusFilter(id as 'ALL' | 'ACTIVE' | 'SOLVED')
          }
          filtersSlot={
            <div className="flex items-center gap-1 rounded-xl border border-border bg-muted/30 p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setArchived(false);
                  setStatusFilter('ALL');
                }}
                className={cn(
                  'rounded-lg px-3 py-1 font-semibold transition-colors',
                  !archived
                    ? 'bg-primary text-primary-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                الجارية
              </button>
              <button
                type="button"
                onClick={() => {
                  setArchived(true);
                  setStatusFilter('ALL');
                }}
                className={cn(
                  'rounded-lg px-3 py-1 font-semibold transition-colors',
                  archived
                    ? 'bg-primary text-primary-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                المؤرشفة
              </button>
            </div>
          }
        />

        <ListPage.Table
          columns={columns}
          items={filtered}
          getRowKey={(item) => item.id}
          loading={loading}
          error={error}
          onRowClick={(item) => router.push(`/helpdesk/${item.id}`)}
          emptyMessage={archived ? 'لا توجد بلاغات مؤرشفة.' : 'لا توجد بلاغات مطابقة.'}
          emptyDescription="انقر على «إبلاغ عن مشكلة جديدة» لإرسال بلاغ تقني لفريق الدعم."
        />
      </ListPage.Card>
    </ListPage>
  );
}
