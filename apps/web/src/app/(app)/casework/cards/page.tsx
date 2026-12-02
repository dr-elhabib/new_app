'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { studioUrl } from '@/lib/studio-url';
import { useRouter } from 'next/navigation';
import { BookOpen, Copy, Edit3, FileText, FolderClosed, Plus, Printer } from 'lucide-react';
import type { TechnicalCardOrigin, TechnicalCardRow } from '@oriachad/shared';
import { ListPage, type ListPageColumn, type ListPageGroup } from '@/components/list-page';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { PromptDialog } from '@/components/ui/prompt-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useUrlParam } from '@/lib/use-url-param';
import { technicalCardsService } from '@/services/technical-cards.service';
import { originBadge } from './origin-badge';

const PAGE_SIZE = 24;

const QUICK_FILTERS = [
  { id: 'ALL', label: 'الكل' },
  { id: 'REFERENCE', label: 'بطاقات مرجعية رسمية' },
  { id: 'OWN', label: 'بطاقات خاصة بي' },
  { id: 'CLONE', label: 'بطاقات منسوخة' },
] as const;

const SORT_OPTIONS = [
  { value: 'titleAr:asc', label: 'العنوان (أ-ي)' },
  { value: 'titleAr:desc', label: 'العنوان (ي-أ)' },
  { value: 'stepsCount:desc', label: 'عدد الخطوات' },
] as const;

function CardsContent() {
  const router = useRouter();
  const [cards, setCards] = useState<TechnicalCardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [cloneTargetId, setCloneTargetId] = useState<number | null>(null);
  const [originFilter, setOriginFilter] = useState<'ALL' | TechnicalCardOrigin>('ALL');
  const [sortBy, setSortBy] = useState('titleAr');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [groupByOrigin, setGroupByOrigin] = useState(false);
  const [currentView, setCurrentView] = useState<OdooViewType>('list');
  const [page, setPage] = useState(1);

  const [q, setQ] = useUrlParam('q');

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    technicalCardsService
      .list({
        origin: originFilter,
        q,
        sortBy,
        sortOrder,
      })
      .then(setCards)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'فشل تحميل البطاقات.'))
      .finally(() => setLoading(false));
  }, [originFilter, q, sortBy, sortOrder]);

  useEffect(load, [load]);

  useEffect(() => {
    setPage(1);
  }, [originFilter, q, sortBy, sortOrder]);

  const handleCreateOwn = async (values: Record<string, string>) => {
    const titleAr = values.titleAr?.trim();
    if (!titleAr) return;
    try {
      const card = await technicalCardsService.create({ titleAr, category: 'OTHER', steps: [] });
      router.push(`/casework/cards/${card.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل إنشاء البطاقة.');
    }
  };

  const clone = async (id: number) => {
    try {
      const card = await technicalCardsService.clone(id);
      router.push(`/casework/cards/${card.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل نسخ البطاقة.');
    }
  };

  const paginatedCards = useMemo(() => {
    if (groupByOrigin) return cards;
    const start = (page - 1) * PAGE_SIZE;
    return cards.slice(start, start + PAGE_SIZE);
  }, [cards, page, groupByOrigin]);

  const groupedByOrigin = useMemo<ListPageGroup<TechnicalCardRow>[] | undefined>(() => {
    if (!groupByOrigin) return undefined;
    const labels: Record<TechnicalCardOrigin, string> = {
      REFERENCE: 'بطاقات مرجعية رسمية',
      OWN: 'بطاقات خاصة بي',
      CLONE: 'بطاقات منسوخة',
    };
    const order: TechnicalCardOrigin[] = ['REFERENCE', 'OWN', 'CLONE'];
    return order
      .map((origin) => ({
        key: origin,
        label: labels[origin],
        items: cards.filter((c) => c.origin === origin),
      }))
      .filter((g) => g.items.length > 0);
  }, [groupByOrigin, cards]);

  const refCount = cards.filter((c) => c.origin === 'REFERENCE').length;
  const ownCount = cards.filter((c) => c.origin === 'OWN').length;
  const cloneCount = cards.filter((c) => c.origin === 'CLONE').length;

  const columns: ListPageColumn<TechnicalCardRow>[] = [
    {
      key: 'titleAr',
      label: 'عنوان البطاقة',
      sortable: true,
      render: (card) => (
        <Link
          href={`/casework/cards/${card.id}`}
          className="font-bold text-slate-900 hover:text-blue-600 transition-colors"
        >
          {card.titleAr}
        </Link>
      ),
    },
    {
      key: 'origin',
      label: 'المصدر',
      render: (card) => {
        const badge = originBadge(card);
        return (
          <span className={`px-2 py-0.5 rounded text-xs font-medium ${badge.className}`}>
            {badge.label}
          </span>
        );
      },
    },
    {
      key: 'category',
      label: 'الفئة',
      render: (card) => <span className="text-xs text-slate-600">{card.category}</span>,
    },
    {
      key: 'stepsCount',
      label: 'الخطوات',
      sortable: true,
      render: (card) => (
        <span className="text-xs font-mono tabular-nums text-slate-600">
          {card.stepsCount} خطوات
        </span>
      ),
    },
    {
      key: 'runMonth',
      label: 'شهر التنفيذ',
      render: (card) => (
        <span className="text-xs tabular-nums text-slate-600">
          {card.runMonth ? `الشهر ${card.runMonth}` : '—'}
        </span>
      ),
    },
    {
      key: 'runWeek',
      label: 'أسبوع التنفيذ',
      render: (card) => (
        <span className="text-xs tabular-nums text-slate-600">
          {card.runWeek ? `الأسبوع ${card.runWeek}` : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      render: (card) => (
        <ListPage.RowActions
          primary={{
            label: 'عرض',
            href: `/casework/cards/${card.id}`,
            icon: <Edit3 className="size-3 text-slate-400" />,
          }}
          menuItems={[
            {
              label: 'طباعة',
              href: studioUrl('card-detail', `/cards/${card.id}`, card.titleAr, '/casework/cards'),
              target: '_blank',
              rel: 'noopener noreferrer',
              icon: <Printer className="size-3.5 text-slate-400" />,
            },
            {
              label: 'نسخ البطاقة',
              icon: <Copy className="size-3.5 text-slate-400" />,
              onClick: () => setCloneTargetId(card.id),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'المتابعة والإرشاد' }, { label: 'البطاقات التقنية' }]}
        title="البطاقات التقنية"
        subtitle="دليل ومستودع البطاقات التقنية والنشاطات التربوية والإرشادية"
        actions={
          <>
            <Link
              href={studioUrl('cards-index', '/cards', 'فهرس البطاقات التقنية', '/casework/cards')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
            >
              <Printer className="size-3.5" />
              طباعة
            </Link>
            <Link
              href="/program/year"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
            >
              البرنامج السنوي
            </Link>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
            >
              <Plus className="size-3.5" />
              بطاقة خاصة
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
          label="إجمالي البطاقات"
          value={cards.length}
          loading={loading}
          tone="slate"
          active={originFilter === 'ALL'}
          onClick={() => setOriginFilter('ALL')}
          icon={<FolderClosed className="size-4" />}
        />
        <ListPage.KpiCard
          label="بطاقات مرجعية رسمية"
          value={refCount}
          loading={loading}
          tone="sky"
          active={originFilter === 'REFERENCE'}
          onClick={() =>
            setOriginFilter(originFilter === 'REFERENCE' ? 'ALL' : 'REFERENCE')
          }
          icon={<BookOpen className="size-4" />}
        />
        <ListPage.KpiCard
          label="بطاقات خاصة بي"
          value={ownCount}
          loading={loading}
          tone="emerald"
          active={originFilter === 'OWN'}
          onClick={() => setOriginFilter(originFilter === 'OWN' ? 'ALL' : 'OWN')}
          icon={<FileText className="size-4" />}
        />
        <ListPage.KpiCard
          label="بطاقات منسوخة"
          value={cloneCount}
          loading={loading}
          tone="amber"
          active={originFilter === 'CLONE'}
          onClick={() => setOriginFilter(originFilter === 'CLONE' ? 'ALL' : 'CLONE')}
          icon={<Copy className="size-4" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="بحث بعنوان البطاقة أو الفئة…"
          quickFilters={QUICK_FILTERS}
          activeQuickFilter={originFilter}
          onQuickFilterChange={(id) => setOriginFilter(id as 'ALL' | TechnicalCardOrigin)}
          groupByToggle={{
            label: 'تجميع حسب المصدر',
            active: groupByOrigin,
            onToggle: () => setGroupByOrigin((prev) => !prev),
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
          availableViews={['list', 'kanban']}
        />

        {currentView === 'list' ? (
          <ListPage.Table
            columns={columns}
            items={paginatedCards}
            groups={groupedByOrigin}
            getRowKey={(c) => c.id}
            loading={loading}
            error={error}
            loadingMessage="جاري تحميل البطاقات…"
            emptyMessage="لا توجد بطاقات مطابقة لشروط البحث"
            emptyDescription="يمكنك إنشاء بطاقة خاصة جديدة أو تعديل شروط البحث."
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(key, dir) => {
              setSortBy(key);
              setSortOrder(dir);
            }}
          />
        ) : (
          <ListPage.Kanban
            items={paginatedCards}
            groups={groupedByOrigin}
            getItemKey={(c) => c.id}
            loading={loading}
            error={error}
            loadingMessage="جاري تحميل البطاقات…"
            emptyMessage="لا توجد بطاقات مطابقة لشروط البحث"
            emptyDescription="يمكنك إنشاء بطاقة خاصة جديدة أو تعديل شروط البحث."
            renderCard={(card) => {
              const badge = originBadge(card);
              return (
                <div className="p-4 border border-slate-200/80 rounded-xl bg-white space-y-3 shadow-2xs hover:border-slate-400 transition-colors">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${badge.className}`}>
                      {badge.label}
                    </span>
                    {card.timeType && (
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium border ${
                          card.timeType === 'PERMANENT'
                            ? 'bg-blue-500/10 text-blue-800 border-blue-500/20'
                            : card.timeType === 'ON_ORDER'
                              ? 'bg-purple-500/10 text-purple-800 border-purple-500/20'
                              : 'bg-amber-500/10 text-amber-800 border-amber-500/20'
                        }`}
                      >
                        {card.timeType === 'PERMANENT'
                          ? 'دائمة'
                          : card.timeType === 'ON_ORDER'
                            ? 'حسب الطلب'
                            : 'مؤقتة'}
                      </span>
                    )}
                    {card.updateAvailable && (
                      <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-500/10 text-amber-800 border border-amber-500/20">
                        تحديث متوفر
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/casework/cards/${card.id}`}
                    className="block font-display font-semibold text-slate-900 hover:text-blue-600 transition-colors"
                  >
                    {card.titleAr}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {card.category} · <span className="tabular-nums">{card.stepsCount}</span> خطوات
                  </p>
                  <div className="flex gap-2 pt-1">
                    <Link
                      href={`/casework/cards/${card.id}`}
                      className="inline-flex h-7 items-center justify-center rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium hover:bg-slate-50 transition-colors"
                    >
                      فتح
                    </Link>
                    <button
                      type="button"
                      onClick={() => setCloneTargetId(card.id)}
                      className="inline-flex h-7 items-center justify-center rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium hover:bg-slate-50 transition-colors"
                    >
                      نسخ
                    </button>
                  </div>
                </div>
              );
            }}
          />
        )}

        {!groupByOrigin && (
          <ListPage.Pagination
            page={page}
            limit={PAGE_SIZE}
            total={cards.length}
            onPageChange={setPage}
          />
        )}
      </ListPage.Card>

      <PromptDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="عنوان البطاقة الجديدة"
        fields={[{ name: 'titleAr', label: 'العنوان', required: true }]}
        onSubmit={handleCreateOwn}
      />

      <OdooConfirmDialog
        open={cloneTargetId !== null}
        onOpenChange={(open) => !open && setCloneTargetId(null)}
        variant="primary"
        title="نسخ البطاقة التقنية"
        description="هل أنت متأكد من رغبتك في إنشاء نسخة خاصة من هذه البطاقة التقنية؟"
        confirmLabel="تأكيد النسخ"
        onConfirm={async () => {
          if (cloneTargetId !== null) {
            await clone(cloneTargetId);
          }
        }}
      />
    </ListPage>
  );
}

export default function AdviserCardsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <CardsContent />
    </Suspense>
  );
}
