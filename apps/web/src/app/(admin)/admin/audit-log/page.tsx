'use client';

import { type AuditLogEntryView } from '@oriachad/shared';
import { Eye, FilterX, RefreshCw, ShieldCheck, UserCheck, X } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ListPage, type ListPageColumn } from '@/components/list-page';
import { adminAuditService } from '@/services/admin-audit.service';
import {
  describeAuditAction,
  describeTargetType,
  formatAuditTimestamp,
  parseAuditMeta,
  TONE_BADGE_CLASSES,
} from './audit-log-helpers';

const AUDIT_PAGE_SIZE = 50;

const TARGET_QUICK_FILTERS = [
  { id: '', label: 'الكل' },
  { id: 'user', label: 'المستخدمون' },
  { id: 'file', label: 'الشهادات والملفات' },
  { id: 'student', label: 'التلاميذ' },
  { id: 'interview', label: 'المقابلات' },
  { id: 'help_article', label: 'المساعدة' },
] as const;

function parseActorUserId(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export default function AdminAuditLogPage() {
  const searchParams = useSearchParams();
  const [items, setItems] = useState<AuditLogEntryView[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [targetTypeFilter, setTargetTypeFilter] = useState('');
  const [actorUserId, setActorUserId] = useState<number | undefined>(() =>
    parseActorUserId(searchParams.get('actorUserId')),
  );
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntryView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setActorUserId(parseActorUserId(searchParams.get('actorUserId')));
  }, [searchParams]);

  const loadAuditLog = useCallback(() => {
    setLoading(true);
    setError(null);
    adminAuditService
      .list({
        page,
        pageSize: AUDIT_PAGE_SIZE,
        q: search || undefined,
        action: actionFilter || undefined,
        targetType: targetTypeFilter || undefined,
        actorUserId,
      })
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'فشل تحميل سجل التدقيق');
      })
      .finally(() => setLoading(false));
  }, [page, search, actionFilter, targetTypeFilter, actorUserId]);

  useEffect(() => {
    loadAuditLog();
  }, [loadAuditLog]);

  useEffect(() => {
    setPage(1);
  }, [search, actionFilter, targetTypeFilter, actorUserId]);

  const hasActiveFilters = Boolean(search || actionFilter || targetTypeFilter || actorUserId);

  const clearAllFilters = () => {
    setSearch('');
    setActionFilter('');
    setTargetTypeFilter('');
    setActorUserId(undefined);
  };

  const columns: ListPageColumn<AuditLogEntryView>[] = [
    {
      key: 'at',
      label: 'التوقيت',
      width: '140px',
      render: (row) => {
        const { date, time } = formatAuditTimestamp(row.at);
        return (
          <div className="tabular-nums leading-tight" dir="ltr">
            <div className="text-xs font-medium text-slate-800">{date}</div>
            <div className="text-[11px] text-slate-400">{time}</div>
          </div>
        );
      },
    },
    {
      key: 'action',
      label: 'الحدث',
      render: (row) => {
        const info = describeAuditAction(row.action);
        return (
          <div className="space-y-1">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TONE_BADGE_CLASSES[info.tone]}`}
            >
              {info.labelAr}
            </span>
            {info.labelAr !== row.action ? (
              <div className="text-[10px] font-mono text-slate-400" dir="ltr">
                {row.action}
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'actor',
      label: 'الفاعل',
      render: (row) =>
        row.actorName ? (
          <div className="text-start space-y-0.5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2">
              <Link
                href={`/admin/members?q=${encodeURIComponent(row.actorEmail ?? row.actorName)}`}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                {row.actorName}
              </Link>
              {row.actorUserId ? (
                <button
                  type="button"
                  onClick={() => setActorUserId(row.actorUserId ?? undefined)}
                  title="تصفية السجل حسب هذا المستخدم"
                  className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                >
                  تصفية
                </button>
              ) : null}
            </div>
            {row.actorEmail ? (
              <div className="text-[11px] text-slate-500" dir="ltr">
                {row.actorEmail}
              </div>
            ) : null}
          </div>
        ) : (
          <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
            النظام
          </span>
        ),
    },
    {
      key: 'target',
      label: 'الهدف',
      render: (row) =>
        row.targetType ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setTargetTypeFilter(row.targetType ?? '');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <span>{describeTargetType(row.targetType)}</span>
            {row.targetId ? (
              <span className="font-mono text-[11px] text-slate-500" dir="ltr">
                #{row.targetId}
              </span>
            ) : null}
          </button>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'meta',
      label: 'التفاصيل',
      render: (row) => {
        const parsed = parseAuditMeta(row.meta);
        if (parsed) {
          const entries = Object.entries(parsed).slice(0, 3);
          return (
            <div className="flex flex-wrap gap-1">
              {entries.map(([k, v]) => (
                <span
                  key={k}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700"
                  dir="ltr"
                >
                  <span className="text-slate-400">{k}:</span>
                  <span className="font-medium">{String(v)}</span>
                </span>
              ))}
            </div>
          );
        }
        if (row.meta) {
          return (
            <code className="block max-w-xs truncate text-[11px] text-slate-600" dir="ltr">
              {row.meta}
            </code>
          );
        }
        return <span className="text-xs text-slate-400">—</span>;
      },
    },
    {
      key: 'inspect',
      label: '',
      width: '56px',
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedEntry(row);
          }}
          aria-label="عرض تفاصيل السجل"
          className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <Eye className="size-4" />
        </button>
      ),
    },
  ];

  const selectedMeta = selectedEntry ? parseAuditMeta(selectedEntry.meta) : null;

  return (
    <ListPage>
      <ListPage.Header
        title="سجل التدقيق والأمان"
        subtitle="متابعة العمليات الإدارية والأمنية المسجلة في النظام وربطها بالمستخدمين"
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin/members' },
          { label: 'سجل التدقيق' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-2xs hover:bg-slate-50"
              >
                <FilterX className="size-3.5" />
                <span>مسح التصفية</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={loadAuditLog}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              <span>تحديث</span>
            </button>
          </div>
        }
      />

      <ListPage.Alert
        message={error ? { type: 'err', text: error } : null}
        onDismiss={() => setError(null)}
      />

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="إجمالي السجلات المطابقة"
          value={total}
          loading={loading}
          tone="slate"
          icon={<ShieldCheck className="size-4" />}
        />
        <ListPage.KpiCard
          label="نطاق الفاعل"
          value={actorUserId ? `المستخدم #${actorUserId}` : 'جميع المستخدمين'}
          loading={loading}
          tone={actorUserId ? 'amber' : 'slate'}
          icon={<UserCheck className="size-4" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="بحث في الإجراء أو الهدف أو التفاصيل…"
          quickFilters={[...TARGET_QUICK_FILTERS]}
          activeQuickFilter={
            TARGET_QUICK_FILTERS.some((f) => f.id === targetTypeFilter) ? targetTypeFilter : ''
          }
          onQuickFilterChange={(id) => setTargetTypeFilter(id)}
          filtersSlot={
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                placeholder="رمز الإجراء (مثال: AUTH_LOGIN_FAILED)"
                aria-label="تصفية حسب رمز الإجراء"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-2xs focus:outline-none focus:ring-1 focus:ring-slate-400"
              />
              {actorUserId ? (
                <button
                  type="button"
                  onClick={() => setActorUserId(undefined)}
                  className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                >
                  <span>المستخدم #{actorUserId}</span>
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>
          }
        />

        <ListPage.Table
          columns={columns}
          items={items}
          getRowKey={(row) => row.id}
          loading={loading}
          loadingMessage="جاري تحميل سجل التدقيق…"
          emptyMessage="لا توجد سجلات مطابقة لمعايير البحث."
          emptyDescription="جرّب تغيير كلمات البحث أو إزالة مرشحات التصفية النشطة."
          emptyAction={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                إظهار جميع السجلات
              </button>
            ) : undefined
          }
          onRowClick={(row) => setSelectedEntry(row)}
        />

        <ListPage.Pagination
          page={page}
          limit={AUDIT_PAGE_SIZE}
          total={total}
          onPageChange={setPage}
        />
      </ListPage.Card>

      {selectedEntry ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setSelectedEntry(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl text-start space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="space-y-1">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONE_BADGE_CLASSES[describeAuditAction(selectedEntry.action).tone]}`}
                >
                  {describeAuditAction(selectedEntry.action).labelAr}
                </span>
                <div className="font-mono text-[11px] text-slate-400" dir="ltr">
                  #{selectedEntry.id} · {selectedEntry.action}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                aria-label="إغلاق"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-slate-400">التوقيت</dt>
                <dd className="mt-0.5 font-medium text-slate-800 tabular-nums" dir="ltr">
                  {new Date(selectedEntry.at).toLocaleString('ar-DZ')}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">الهدف</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {selectedEntry.targetType
                    ? `${describeTargetType(selectedEntry.targetType)}${selectedEntry.targetId ? ` #${selectedEntry.targetId}` : ''}`
                    : '—'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-400">الفاعل</dt>
                <dd className="mt-0.5 flex flex-wrap items-center gap-2">
                  {selectedEntry.actorName ? (
                    <>
                      <Link
                        href={`/admin/members?q=${encodeURIComponent(selectedEntry.actorEmail ?? selectedEntry.actorName)}`}
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        {selectedEntry.actorName}
                      </Link>
                      {selectedEntry.actorEmail ? (
                        <span className="text-slate-500" dir="ltr">
                          ({selectedEntry.actorEmail})
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <span className="text-slate-500">النظام</span>
                  )}
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5">
              <div className="text-xs text-slate-400">البيانات الإضافية</div>
              {selectedMeta ? (
                <pre
                  className="max-h-48 overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-700"
                  dir="ltr"
                >
                  {JSON.stringify(selectedMeta, null, 2)}
                </pre>
              ) : (
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-500">
                  {selectedEntry.meta ?? 'لا توجد تفاصيل إضافية.'}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </ListPage>
  );
}
