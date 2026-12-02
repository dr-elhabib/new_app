'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { studioUrl } from '@/lib/studio-url';
import { useRouter } from 'next/navigation';
import {
  ArrowUpLeft,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  FolderClosed,
  Play,
  Plus,
  Radio,
  Sparkles,
} from 'lucide-react';
import type { InterviewStatusCounts, InterviewView, SchoolYearDto } from '@oriachad/shared';
import { formatInterviewNumber, isParentInterview } from '@oriachad/shared';
import { ListPage, type ListPageColumn, type ListPageGroup } from '@/components/list-page';
import { InterviewKanban } from '@/components/odoo/InterviewKanban';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { escapeHtml } from '@/lib/escape-html';
import { getSelectedYearId, useSession } from '@/lib/session';
import { getInitials } from '@/lib/utils';
import { useUrlParam } from '@/lib/use-url-param';
import { interviewsService, type InterviewsListParams } from '@/services/interviews.service';
import { schoolYearsService } from '@/services/school-years.service';
import { InterviewFormModal } from './components/InterviewFormModal';

const PAGE_SIZE = 25;

const QUICK_FILTERS = [
  { id: 'ALL', label: 'الكل' },
  { id: 'INDIVIDUAL', label: 'فردية مع التلميذ' },
  { id: 'PARENT', label: 'مع الولي' },
  { id: 'GROUP', label: 'جماعية' },
] as const;

const SORT_OPTIONS = [
  { value: 'newest', label: 'الأحدث أولاً' },
  { value: 'oldest', label: 'الأقدم أولاً' },
  { value: 'number', label: 'حسب الرقم' },
] as const;

const MONTHS_AR = [
  'جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان',
  'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

function formatArabicDateTime(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  let hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'م' : 'ص';
  hours = hours % 12 || 12;
  return `${d.getDate()} ${MONTHS_AR[d.getMonth()]} ${d.getFullYear()} • ${hours.toString().padStart(2, '0')}:${minutes} ${ampm}`;
}

function resolveTargetName(item: InterviewView): string {
  if (item.kind !== 'GROUP') return item.student?.fullName || '—';
  if (item.group?.nameAr) return item.group.nameAr;
  if (item.attendance && item.attendance.length > 0) {
    const count = item.attendance.length;
    const unit = count > 10 ? 'تلميذ' : 'تلاميذ';
    return item.student?.classCode
      ? `فوج تلاميذ ${item.student.classCode} (${count} ${unit})`
      : `فوج تلاميذ (${count} ${unit})`;
  }
  return item.student?.fullName || 'فوج تلاميذ';
}

export default function InterviewsListPage() {
  const router = useRouter();
  const { session } = useSession();
  const activeYearId = getSelectedYearId() ?? session?.currentYearId ?? null;
  const [years, setYears] = useState<SchoolYearDto[]>([]);
  const [interviews, setInterviews] = useState<InterviewView[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<InterviewStatusCounts | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SCHEDULED' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED'>('ALL');
  const [quickFilter, setQuickFilter] = useState<'ALL' | 'INDIVIDUAL' | 'PARENT' | 'GROUP'>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'number'>('newest');
  const [groupByStatus, setGroupByStatus] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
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
  const [cancelTarget, setCancelTarget] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    schoolYearsService
      .listPublished()
      .then((list) => {
        if (!cancelled) setYears(list);
      })
      .catch(() => {
        /* fallback: leave years empty; number formatting degrades to padded number */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeYearLabel = useMemo(() => {
    if (years.length === 0) return null;
    const match = activeYearId !== null ? years.find((y) => y.id === activeYearId) : undefined;
    return (match ?? years[0])?.label ?? null;
  }, [years, activeYearId]);

  const nextFormattedNum = useMemo(() => {
    const maxNumber = interviews.reduce((max, item) => Math.max(max, item.number), 0);
    const next = maxNumber + 1;
    return activeYearLabel
      ? formatInterviewNumber(activeYearLabel, next)
      : String(next).padStart(3, '0');
  }, [interviews, activeYearLabel]);

  const buildListParams = useCallback(
    (overrideLimit?: number): InterviewsListParams => {
      const params: InterviewsListParams = {
        page: overrideLimit ? 1 : page,
        limit: overrideLimit ?? (currentView === 'kanban' || groupByStatus ? 100 : PAGE_SIZE),
        sortBy: sortBy === 'number' ? 'number' : 'scheduledAt',
        sortOrder: sortBy === 'oldest' ? 'asc' : 'desc',
      };
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (quickFilter === 'GROUP') params.kind = 'GROUP';
      else if (quickFilter === 'INDIVIDUAL') {
        params.kind = 'INDIVIDUAL';
        params.withParent = false;
      } else if (quickFilter === 'PARENT') {
        params.kind = 'INDIVIDUAL';
        params.withParent = true;
      }
      if (search.trim()) params.q = search.trim();
      return params;
    },
    [page, currentView, groupByStatus, sortBy, statusFilter, quickFilter, search],
  );

  useEffect(() => {
    setLoading(true);
    const params = buildListParams();

    const timer = setTimeout(() => {
      interviewsService
        .list(params)
        .then((res) => {
          setInterviews(res.items);
          setTotal(res.total);
          if (res.counts) setCounts(res.counts);
        })
        .catch((err: unknown) => {
          setMsg({
            type: 'err',
            text: err instanceof Error ? err.message : 'فشل تحميل قائمة المقابلات.',
          });
        })
        .finally(() => setLoading(false));
    }, search.trim() ? 250 : 0);
    return () => clearTimeout(timer);
  }, [buildListParams, search, refreshKey]);

  const handleStartInterview = async (id: number) => {
    try {
      await interviewsService.start(id);
      router.push(`/casework/interviews/${id}`);
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل بدء المقابلة.',
      });
    }
  };

  const handleCancel = async () => {
    if (cancelTarget === null) return;
    try {
      await interviewsService.cancel(cancelTarget);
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

  const totalCount = counts?.all ?? total;
  const inProgressCount = counts?.inProgress ?? interviews.filter((i) => i.status === 'IN_PROGRESS').length;
  const scheduledCount = counts?.scheduled ?? interviews.filter((i) => i.status === 'SCHEDULED').length;
  const doneCount = counts?.done ?? interviews.filter((i) => i.status === 'DONE').length;

  useEffect(() => {
    setPage(1);
  }, [statusFilter, quickFilter, search, sortBy]);

  const groupedInterviews = useMemo<ListPageGroup<InterviewView>[] | undefined>(() => {
    if (!groupByStatus) return undefined;
    const labels: Record<string, string> = {
      IN_PROGRESS: 'جارية الآن',
      SCHEDULED: 'مبرمجة',
      DONE: 'منجزة وموثقة',
      CANCELLED: 'ملغاة',
    };
    const order = ['IN_PROGRESS', 'SCHEDULED', 'DONE', 'CANCELLED'];
    return order
      .map((st) => ({
        key: st,
        label: labels[st] ?? st,
        items: interviews.filter((i) => i.status === st),
      }))
      .filter((g) => g.items.length > 0);
  }, [groupByStatus, interviews]);

  const handleExportPrint = async () => {
    try {
      const res = await interviewsService.list(buildListParams(100));
      const rows = res.items;
      const printWindow = window.open('', '_blank');
      if (!printWindow) return;

      const statusLabel: Record<string, string> = {
        SCHEDULED: 'مبرمجة',
        IN_PROGRESS: 'جارية الآن',
        DONE: 'منجزة',
        CANCELLED: 'ملغاة',
      };
      const outcomeLabel: Record<string, string> = {
        RESOLVED: 'تم الحل',
        CONTINUE: 'متابعة',
        REFERRED: 'تحويل',
      };

      const rowsHtml = rows
        .map((item) => {
          const num =
            item.formattedNumber ??
            (activeYearLabel
              ? formatInterviewNumber(activeYearLabel, item.number)
              : String(item.number).padStart(3, '0'));
          const kindLabel =
            item.kind === 'GROUP'
              ? 'جماعية'
              : isParentInterview(item)
                ? 'مع الولي'
                : 'فردية';
          const target = resolveTargetName(item);
          const diag = item.diagnosisSnapshot?.titleAr ?? '—';
          const dateStr = formatArabicDateTime(item.conductedAt || item.scheduledAt) || '—';
          const status = statusLabel[item.status] ?? item.status;
          const outcome = item.outcome ? outcomeLabel[item.outcome] ?? item.outcome : '—';
          return `<tr>
            <td>${escapeHtml(num)}</td>
            <td>${escapeHtml(target)}</td>
            <td>${escapeHtml(kindLabel)}</td>
            <td>${escapeHtml(diag)}</td>
            <td>${escapeHtml(dateStr)}</td>
            <td>${escapeHtml(status)}</td>
            <td>${escapeHtml(outcome)}</td>
          </tr>`;
        })
        .join('');

      printWindow.document.write(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>سجل المقابلات الإرشادية</title>
  <style>
    @page { size: A4 landscape; margin: 1.5cm; }
    body { font-family: 'Tajawal', 'Arial', sans-serif; direction: rtl; color: #0f172a; margin: 0; }
    .header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #1e435a; padding-bottom: 10px; margin-bottom: 16px; }
    h1 { font-size: 18px; margin: 0; color: #1e435a; }
    .meta { font-size: 12px; color: #475569; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; }
    th { background: #f1f5f9; font-weight: bold; }
    tr:nth-child(even) td { background: #f8fafc; }
  </style>
</head>
<body>
  <div class="header">
    <h1>سجل المقابلات الإرشادية ${activeYearLabel ? `(${escapeHtml(activeYearLabel)})` : ''}</h1>
    <div class="meta">العدد: ${rows.length} مقابلة • تاريخ الطباعة: ${new Date().toLocaleDateString('ar-DZ')}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th>الرقم</th>
        <th>التلميذ / المجموعة</th>
        <th>النوع</th>
        <th>التشخيص</th>
        <th>التاريخ</th>
        <th>الحالة</th>
        <th>النتيجة</th>
      </tr>
    </thead>
    <tbody>${rowsHtml || '<tr><td colspan="7" style="text-align:center">لا توجد مقابلات</td></tr>'}</tbody>
  </table>
</body>
</html>`);
      printWindow.document.close();
      printWindow.print();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذّر إعداد سجل الطباعة.',
      });
    }
  };

  const columns: ListPageColumn<InterviewView>[] = [
    {
      key: 'number',
      label: 'رقم المقابلة والعنوان',
      render: (item) => {
        const formattedNum =
          item.formattedNumber ??
          (activeYearLabel
            ? formatInterviewNumber(activeYearLabel, item.number)
            : String(item.number).padStart(3, '0'));
        const titleText =
          item.notes?.trim() ||
          (item.diagnosisSnapshot?.titleAr
            ? `تنفيذ إجراء المقابلات الإرشادية رقم ${formattedNum}`
            : item.kind === 'GROUP'
              ? `جلسة توجيه جماعية رقم ${formattedNum}`
              : `مقابلة إرشادية رقم ${formattedNum}`);
        return (
          <div>
            <Link
              href={`/casework/interviews/${item.id}`}
              className="block font-mono font-bold text-slate-900 text-xs hover:text-blue-600 transition-colors"
            >
              {formattedNum}
            </Link>
            <div className="text-[11px] text-slate-600 truncate max-w-xs mt-0.5" title={titleText}>
              {titleText}
            </div>
          </div>
        );
      },
    },
    {
      key: 'target',
      label: 'التلميذ / المجموعة',
      render: (item) => {
        const isGroup = item.kind === 'GROUP';
        const targetName = resolveTargetName(item);
        const targetClass = item.student?.classCode || '';
        return (
          <div className="flex items-center gap-2.5">
            <span className="size-8 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-[11px] flex items-center justify-center shrink-0">
              {getInitials(targetName, isGroup)}
            </span>
            <div className="min-w-0">
              <div className="font-bold text-slate-800 truncate max-w-[170px]" title={targetName}>
                {targetName}
              </div>
              {targetClass && <div className="text-[11px] font-mono text-slate-400 mt-0.5">{targetClass}</div>}
            </div>
          </div>
        );
      },
    },
    {
      key: 'diagnosis',
      label: 'التشخيص',
      render: (item) =>
        item.diagnosisSnapshot?.titleAr ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F3E8FF] text-[#7E22CE] border border-[#E9D5FF]">
            <Sparkles className="size-3 text-[#9333EA] shrink-0" />
            <span className="truncate max-w-[160px]" title={item.diagnosisSnapshot.titleAr}>
              {item.diagnosisSnapshot.titleAr}
            </span>
          </span>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        ),
    },
    {
      key: 'kind',
      label: 'النوع',
      render: (item) => {
        if (item.kind === 'GROUP') {
          return (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]">
              جماعية
            </span>
          );
        }
        if (isParentInterview(item)) {
          return (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]">
              مع الولي
            </span>
          );
        }
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD]">
            فردية
          </span>
        );
      },
    },
    {
      key: 'scheduledAt',
      label: 'الموعد',
      cellClassName: 'whitespace-nowrap',
      render: (item) =>
        item.scheduledAt || item.conductedAt ? (
          <span className="text-xs text-slate-700 font-medium">
            {formatArabicDateTime(item.scheduledAt || item.conductedAt)}
          </span>
        ) : (
          <Link
            href={`/casework/interviews/${item.id}`}
            className="inline-flex items-center gap-1 text-[11px] text-[#B45309] bg-[#FEF3C7] border border-dashed border-[#F59E0B] rounded-md px-2 py-0.5 hover:bg-[#FDE68A] transition-colors"
          >
            <Calendar className="size-3" />
            تحديد الموعد
          </Link>
        ),
    },
    {
      key: 'status',
      label: 'الحالة',
      cellClassName: 'whitespace-nowrap',
      render: (item) => {
        if (item.status === 'SCHEDULED') {
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]">
              <span className="size-1.5 rounded-full bg-[#F59E0B]" />
              مبرمجة
            </span>
          );
        }
        if (item.status === 'IN_PROGRESS') {
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD]">
              <span className="size-1.5 rounded-full bg-[#0284C7] animate-pulse" />
              جارية الآن
            </span>
          );
        }
        if (item.status === 'DONE') {
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]">
              <CheckCircle2 className="size-3 text-[#16A34A]" />
              منجزة
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-500 border border-slate-200">
            <span className="size-1.5 rounded-full bg-slate-400" />
            ملغاة
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      cellClassName: 'whitespace-nowrap',
      render: (item) => (
        <ListPage.RowActions
          primary={
            item.status === 'SCHEDULED'
              ? {
                  label: 'بدء المقابلة',
                  onClick: () => handleStartInterview(item.id),
                  icon: <Play className="size-3 text-slate-400 fill-slate-400" />,
                }
              : item.status === 'IN_PROGRESS'
                ? {
                    label: 'متابعة الجلسة',
                    href: `/casework/interviews/${item.id}`,
                    tone: 'primary',
                    icon: <ArrowUpLeft className="size-3 text-white" />,
                  }
                : {
                    label: 'عرض',
                    href: `/casework/interviews/${item.id}`,
                    icon: <FileText className="size-3 text-slate-400" />,
                  }
          }
          menuItems={[
            { label: 'عرض', href: `/casework/interviews/${item.id}` },
            ...(item.status !== 'CANCELLED'
              ? [
                  {
                    label: 'إلغاء',
                    variant: 'danger' as const,
                    onClick: () => setCancelTarget(item.id),
                  },
                ]
              : []),
          ]}
        />
      ),
    },
  ];

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'المتابعة والإرشاد' }, { label: 'المقابلات الإرشادية' }]}
        title="المقابلات الإرشادية"
        subtitle="جدولة، تنفيذ وتوثيق المقابلات الفردية والجماعية مع التلاميذ والأولياء"
        actions={
          <>
            <Link
              href={studioUrl('interviews-report', '/interviews?limit=100', 'تقرير المقابلات الإرشادية', '/casework/interviews')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
            >
              طباعة
            </Link>
            <button
              type="button"
              onClick={handleExportPrint}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors cursor-pointer"
            >
              <Download className="size-3.5 text-slate-500" />
              تصدير السجل
            </button>
            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
            >
              <Plus className="size-3.5" />
              مقابلة جديدة
            </button>
          </>
        }
      />

      <ListPage.Alert message={msg} onDismiss={() => setMsg(null)} />

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="إجمالي المقابلات"
          value={totalCount}
          loading={loading}
          tone="slate"
          active={statusFilter === 'ALL'}
          onClick={() => setStatusFilter('ALL')}
          badge={
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-50 border border-slate-200/60 px-2 py-0.5 rounded-md">
              <span className="size-1.5 rounded-full bg-blue-500" />
              الكل
            </span>
          }
          icon={<FolderClosed className="size-4" />}
        />
        <ListPage.KpiCard
          label="جارية الآن"
          value={inProgressCount}
          loading={loading}
          tone="sky"
          active={statusFilter === 'IN_PROGRESS'}
          onClick={() => setStatusFilter(statusFilter === 'IN_PROGRESS' ? 'ALL' : 'IN_PROGRESS')}
          icon={<Radio className="size-4" />}
        />
        <ListPage.KpiCard
          label="مبرمجة"
          value={scheduledCount}
          loading={loading}
          tone="amber"
          active={statusFilter === 'SCHEDULED'}
          onClick={() => setStatusFilter(statusFilter === 'SCHEDULED' ? 'ALL' : 'SCHEDULED')}
          icon={<Calendar className="size-4" />}
        />
        <ListPage.KpiCard
          label="منجزة وموثقة"
          value={doneCount}
          loading={loading}
          tone="emerald"
          active={statusFilter === 'DONE'}
          onClick={() => setStatusFilter(statusFilter === 'DONE' ? 'ALL' : 'DONE')}
          icon={<CheckCircle2 className="size-4" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="بحث برقم المقابلة، التلميذ أو التشخيص..."
          quickFilters={QUICK_FILTERS}
          activeQuickFilter={quickFilter}
          onQuickFilterChange={(id) =>
            setQuickFilter(id as 'ALL' | 'INDIVIDUAL' | 'PARENT' | 'GROUP')
          }
          groupByToggle={{
            label: 'تجميع حسب الحالة',
            active: groupByStatus,
            onToggle: () => setGroupByStatus((prev) => !prev),
          }}
          sortOptions={SORT_OPTIONS}
          sortValue={sortBy}
          onSortChange={(val) => setSortBy(val as 'newest' | 'oldest' | 'number')}
          viewMode={currentView}
          onViewModeChange={handleViewChange}
          availableViews={['list', 'kanban']}
        />

        {currentView === 'kanban' ? (
          <ListPage.Kanban loading={loading} loadingMessage="جاري تحميل المقابلات…">
            <InterviewKanban
              items={interviews}
              onStart={handleStartInterview}
              onCancel={setCancelTarget}
            />
          </ListPage.Kanban>
        ) : (
          <>
            <ListPage.Table
              columns={columns}
              items={interviews}
              groups={groupedInterviews}
              getRowKey={(item) => item.id}
              loading={loading}
              loadingMessage="جاري تحميل المقابلات…"
              emptyMessage="لا توجد مقابلات مطابقة لشروط البحث"
              emptyDescription="جرّب تعديل كلمات البحث أو الفلاتر، أو أنشئ مقابلة إرشادية جديدة."
            />
            {!groupByStatus && (
              <ListPage.Pagination
                page={page}
                limit={PAGE_SIZE}
                total={total}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </ListPage.Card>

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

      <InterviewFormModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        nextFormattedNum={nextFormattedNum}
        onSuccess={(created, startImmediately) => {
          setMsg({ type: 'ok', text: `تم إنشاء المقابلة رقم ${created.number} بنجاح.` });
          setRefreshKey((k) => k + 1);
          if (startImmediately) {
            router.push(`/casework/interviews/${created.id}`);
          }
        }}
        onError={(errorMsg) => {
          setMsg({ type: 'err', text: errorMsg });
        }}
      />
    </ListPage>
  );
}
