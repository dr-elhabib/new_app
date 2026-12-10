'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  type HelpdeskReportListItemView,
  HelpdeskReportStatus,
} from '@oriachad/shared';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Inbox,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { StatusBadge } from '@/components/helpdesk/StatusBadge';
import {
  ListPage,
  type ListPageColumn,
  type QuickFilterOption,
} from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { usePolling } from '@/hooks/use-polling';
import { formatDayAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';
import { adminHelpdeskService } from '@/services/admin-helpdesk.service';

export default function AdminHelpdeskReportsPage() {
  const router = useRouter();
  const [archived, setArchived] = useState(false);
  const [status, setStatus] = useState<HelpdeskReportStatus | ''>('');
  const [route, setRoute] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [appVersion, setAppVersion] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [showTechFilters, setShowTechFilters] = useState(false);

  const [items, setItems] = useState<HelpdeskReportListItemView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'poll') => {
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      try {
        const res = await adminHelpdeskService.listReports({
          archived,
          ...(status ? { status } : {}),
          ...(route.trim() ? { route: route.trim() } : {}),
          ...(errorCode.trim() ? { errorCode: errorCode.trim() } : {}),
          ...(appVersion.trim() ? { appVersion: appVersion.trim() } : {}),
          ...(q.trim() ? { q: q.trim() } : {}),
          page,
          pageSize: 25,
        });
        setItems(res.items);
        setTotal(res.total);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذّر تحميل البلاغات.');
      } finally {
        if (mode === 'initial') setLoading(false);
        if (mode === 'refresh') setRefreshing(false);
      }
    },
    [archived, status, route, errorCode, appVersion, q, page],
  );

  useEffect(() => {
    void load('initial');
  }, [load]);

  usePolling(() => load('poll'), 30000, true);

  const counts = useMemo(() => {
    let open = 0;
    let answered = 0;
    let solved = 0;
    for (const item of items) {
      if (item.status === HelpdeskReportStatus.OPEN) open++;
      else if (item.status === HelpdeskReportStatus.ANSWERED) answered++;
      else if (item.status === HelpdeskReportStatus.SOLVED) solved++;
    }
    return { total, open, answered, solved };
  }, [items, total]);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(items, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `helpdesk-reports-page-${page}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const quickFilters: QuickFilterOption[] = [
    { id: '', label: 'الكل' },
    { id: HelpdeskReportStatus.OPEN, label: 'جديد' },
    { id: HelpdeskReportStatus.ANSWERED, label: 'قيد المراجعة' },
    { id: HelpdeskReportStatus.SOLVED, label: 'محلول' },
  ];

  const columns: ListPageColumn<HelpdeskReportListItemView>[] = [
    {
      key: 'subject',
      label: 'البلاغ والمبلّغ',
      render: (item) => (
        <div>
          <div className="flex items-center gap-2">
            {item.unread && (
              <span
                aria-label="غير مقروء"
                className="size-2 shrink-0 rounded-full bg-primary"
              />
            )}
            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
              #{item.id}
            </span>
            <span className="font-bold text-foreground">{item.subject}</span>
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {item.adviser?.fullName ?? 'مستشار'}
          </p>
        </div>
      ),
    },
    {
      key: 'establishment',
      label: 'المؤسسة والتاريخ',
      render: (item) => (
        <div>
          <p className="font-medium text-foreground">
            {item.adviser?.establishmentName ?? '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {formatDayAr(item.lastMessageAt.slice(0, 10))}
          </p>
        </div>
      ),
    },
    {
      key: 'technical',
      label: 'المعطيات التقنية',
      render: (item) => (
        <div className="flex flex-wrap items-center gap-1.5" dir="ltr">
          {item.route && (
            <span className="rounded-md border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-[10px] text-foreground">
              {item.route}
            </span>
          )}
          {item.errorCodes.slice(0, 2).map((code) => (
            <span
              key={code}
              className="rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-700"
            >
              {code}
            </span>
          ))}
          <span className="rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 font-mono text-[10px] text-sky-700">
            v{item.appVersion}
          </span>
        </div>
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
          href={`/admin/helpdesk/reports/${item.id}`}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-muted/60"
        >
          معاينة والرد
        </Link>
      ),
    },
  ];

  return (
    <ListPage className="mx-auto max-w-6xl">
      <ListPage.Header
        breadcrumbs={[{ label: 'الدعم' }, { label: 'البلاغات' }]}
        title="بلاغات المستخدمين والدعم الفني"
        subtitle="متابعة ومعالجة الأخطاء التقنية وبلاغات مستشاري التوجيه مع بيانات المسار وإصدار التطبيق"
        actions={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void load('refresh')}
              disabled={refreshing}
              className="gap-1.5 rounded-xl bg-card"
            >
              <RefreshCw
                className={cn('size-3.5', refreshing && 'animate-spin')}
                aria-hidden="true"
              />
              <span>تحديث</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleExport}
              disabled={items.length === 0}
              className="gap-1.5 rounded-xl"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>تصدير السجل</span>
            </Button>
          </div>
        }
      />

      <ListPage.KpiRow columns={4}>
        <ListPage.KpiCard
          label="إجمالي البلاغات"
          value={counts.total}
          tone="slate"
          active={status === ''}
          loading={loading}
          onClick={() => {
            setStatus('');
            setPage(1);
          }}
          icon={<Inbox className="size-4" aria-hidden="true" />}
        />
        <ListPage.KpiCard
          label="بلاغات جديدة (بانتظار الرد)"
          value={counts.open}
          tone="rose"
          active={status === HelpdeskReportStatus.OPEN}
          loading={loading}
          onClick={() => {
            setStatus(HelpdeskReportStatus.OPEN);
            setPage(1);
          }}
          icon={<AlertCircle className="size-4" aria-hidden="true" />}
        />
        <ListPage.KpiCard
          label="قيد المراجعة التقنية"
          value={counts.answered}
          tone="amber"
          active={status === HelpdeskReportStatus.ANSWERED}
          loading={loading}
          onClick={() => {
            setStatus(HelpdeskReportStatus.ANSWERED);
            setPage(1);
          }}
          icon={<Clock className="size-4" aria-hidden="true" />}
        />
        <ListPage.KpiCard
          label="بلاغات محلولة"
          value={counts.solved}
          tone="emerald"
          active={status === HelpdeskReportStatus.SOLVED}
          loading={loading}
          onClick={() => {
            setStatus(HelpdeskReportStatus.SOLVED);
            setPage(1);
          }}
          icon={<CheckCircle2 className="size-4" aria-hidden="true" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={q}
          onSearchChange={(val) => {
            setQ(val);
            setPage(1);
          }}
          searchPlaceholder="ابحث في عنوان البلاغ…"
          quickFilters={quickFilters}
          activeQuickFilter={status}
          onQuickFilterChange={(val) => {
            setStatus(val as HelpdeskReportStatus | '');
            setPage(1);
          }}
          filtersSlot={
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowTechFilters((v) => !v)}
                className="h-9 gap-1.5 rounded-xl text-xs"
              >
                <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                <span>فلاتر تقنية</span>
              </Button>
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-border px-3 text-xs font-medium hover:bg-muted/40">
                <input
                  type="checkbox"
                  checked={archived}
                  onChange={(e) => {
                    setArchived(e.target.checked);
                    setPage(1);
                  }}
                  className="rounded border-input"
                />
                <span>مؤرشفة</span>
              </label>
            </div>
          }
        />

        {showTechFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-b border-border/80 bg-muted/15 px-4 py-3">
            <input
              type="text"
              value={route}
              onChange={(e) => {
                setRoute(e.target.value);
                setPage(1);
              }}
              placeholder="المسار (مثال: /data/grades)"
              className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
            />
            <input
              type="text"
              value={errorCode}
              onChange={(e) => {
                setErrorCode(e.target.value);
                setPage(1);
              }}
              placeholder="رمز الخطأ (مثال: UNKNOWN)"
              className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
            />
            <input
              type="text"
              value={appVersion}
              onChange={(e) => {
                setAppVersion(e.target.value);
                setPage(1);
              }}
              placeholder="إصدار التطبيق"
              className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
            />
          </div>
        )}

        <ListPage.Table
          columns={columns}
          items={items}
          getRowKey={(item) => item.id}
          loading={loading}
          error={error}
          onRowClick={(item) => router.push(`/admin/helpdesk/reports/${item.id}`)}
          emptyMessage="لا توجد بلاغات مطابقة."
        />

        <ListPage.Pagination
          page={page}
          limit={25}
          total={total}
          onPageChange={setPage}
        />
      </ListPage.Card>
    </ListPage>
  );
}
