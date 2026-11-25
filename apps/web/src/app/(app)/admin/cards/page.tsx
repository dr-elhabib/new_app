'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  type PublicationTarget,
  type PublishReport,
  type ReferenceCardDto,
  SchoolType,
  TimeType,
} from '@oriachad/shared';
import {
  Archive,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Infinity as InfinityIcon,
  ListTree,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { ListPage, type ListPageColumn, type ListPageGroup } from '@/components/list-page';
import type { OdooViewType } from '@/components/odoo/ViewSwitcher';
import { toast } from '@/components/ui/use-toast';
import { adminCardsService } from '@/services/admin-cards.service';
import { cn } from '@/lib/utils';

const AUDIENCE_NAMES: Record<string, string> = {
  ALL: 'جميع الأطوار',
  PRIMARY: 'ابتدائي',
  MIDDLE: 'متوسط',
  SECONDARY: 'ثانوي',
};

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  TCE: { bg: 'bg-purple-50 dark:bg-purple-950/40', text: 'text-purple-700 dark:text-purple-300', border: 'border-purple-200 dark:border-purple-800' },
  TCG: { bg: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-200 dark:border-blue-800' },
  TCI: { bg: 'bg-sky-50 dark:bg-sky-950/40', text: 'text-sky-700 dark:text-sky-300', border: 'border-sky-200 dark:border-sky-800' },
  TCP: { bg: 'bg-indigo-50 dark:bg-indigo-950/40', text: 'text-indigo-700 dark:text-indigo-300', border: 'border-indigo-200 dark:border-indigo-800' },
  TC0: { bg: 'bg-emerald-50 dark:bg-emerald-950/40', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-200 dark:border-emerald-800' },
  TCT: { bg: 'bg-amber-50 dark:bg-amber-950/40', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-200 dark:border-amber-800' },
  TCD: { bg: 'bg-rose-50 dark:bg-rose-950/40', text: 'text-rose-700 dark:text-rose-300', border: 'border-rose-200 dark:border-rose-800' },
};

function getCategoryCode(card: ReferenceCardDto): string {
  const code = (card.code || '').trim().toUpperCase();
  if (code.startsWith('TC') && code.length >= 3) {
    return code.slice(0, 3);
  }
  const cat = (card.category || '').toLowerCase();
  if (cat.includes('تقويم') || cat.includes('فحص')) return 'TCE';
  if (cat.includes('إعلام') || cat.includes('اعلام')) return 'TCI';
  if (cat.includes('إرشاد') || cat.includes('متابعة')) return 'TCG';
  if (cat.includes('توثيق')) return 'TCP';
  if (cat.includes('توجيه')) return 'TC0';
  if (cat.includes('دراسات')) return 'TCT';
  if (cat.includes('نشاطات')) return 'TCD';
  return card.category?.slice(0, 3).toUpperCase() || 'TCE';
}

export default function AdminReferenceCardsPage() {
  const [cards, setCards] = useState<ReferenceCardDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters & Search
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [audienceFilter, setAudienceFilter] = useState<string>('ALL');
  const [timeTypeFilter, setTimeTypeFilter] = useState<string>('ALL');
  const [kpiFilter, setKpiFilter] = useState<'ALL' | 'PUBLISHED' | 'NO_STEPS' | 'DRAFTS'>('ALL');
  const [groupByCategory, setGroupByCategory] = useState(false);
  const [viewMode, setViewMode] = useState<OdooViewType>('list');
  const [page, setPage] = useState(1);

  // Sorting
  const [sortBy, setSortBy] = useState<'code' | 'titleAr' | 'category' | 'version' | 'id'>('code');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Archive Confirm Dialog
  const [archiveCardId, setArchiveCardId] = useState<number | null>(null);
  const [archiving, setArchiving] = useState(false);

  // Publish Dialog
  const [publishCard, setPublishCard] = useState<ReferenceCardDto | null>(null);
  const [publishNote, setPublishNote] = useState('');
  const [targetKind, setTargetKind] = useState<'ALL' | 'SCHOOL_TYPE' | 'ADVISERS'>('ALL');
  const [targetSchoolType, setTargetSchoolType] = useState<SchoolType>(SchoolType.SECONDARY);
  const [targetUserIds, setTargetUserIds] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishReport, setPublishReport] = useState<PublishReport | null>(null);

  const loadCards = useCallback(() => {
    setLoading(true);
    adminCardsService
      .list()
      .then(setCards)
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل البطاقات المرجعية.',
        });
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadCards();
  }, [loadCards]);

  // Handle Archive
  const handleArchive = async () => {
    if (!archiveCardId) return;
    setArchiving(true);
    try {
      await adminCardsService.archive(archiveCardId);
      toast({ title: 'تمت أرشفة البطاقة بنجاح' });
      setArchiveCardId(null);
      loadCards();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل أرشفة البطاقة.',
        variant: 'destructive',
      });
    } finally {
      setArchiving(false);
    }
  };

  // Handle Publish
  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publishCard) return;

    let target: PublicationTarget;
    if (targetKind === 'ALL') {
      target = { kind: 'ALL' };
    } else if (targetKind === 'SCHOOL_TYPE') {
      target = { kind: 'SCHOOL_TYPE', schoolType: targetSchoolType };
    } else {
      const ids = targetUserIds
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      target = { kind: 'ADVISERS', userIds: ids };
    }

    setPublishing(true);
    try {
      const rep = await adminCardsService.publish(publishCard.id, { noteAr: publishNote, target });
      setPublishReport(rep);
      toast({ title: `تم نشر البطاقة ${publishCard.titleAr} بنجاح!` });
      loadCards();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل نشر البطاقة.',
        variant: 'destructive',
      });
    } finally {
      setPublishing(false);
    }
  };

  // Export Guide (CSV)
  const handleExport = () => {
    const headers = ['الرمز', 'العنوان', 'الفئة', 'الطور', 'التوقيت', 'عدد الخطوات', 'الإصدار', 'حالة النشر'];
    const rows = cards.map((c) => [
      c.code || '',
      `"${(c.titleAr || '').replace(/"/g, '""')}"`,
      c.category || '',
      AUDIENCE_NAMES[c.audience] || c.audience,
      c.timeType || '',
      c.steps?.length || 0,
      `v${c.version}`,
      c.publishedVersion !== null ? `منشور (v${c.publishedVersion})` : 'مسودة',
    ]);
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dalil-reference-cards-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'تم تصدير دليل البطاقات المرجعية بنجاح' });
  };

  // Distinct categories available in current cards
  const distinctCategoryCodes = useMemo(() => {
    const set = new Set<string>();
    cards.forEach((c) => {
      const catCode = getCategoryCode(c);
      if (catCode) set.add(catCode);
    });
    return Array.from(set).sort();
  }, [cards]);

  // KPI Metrics Calculation
  const totalCount = cards.length;
  const publishedCount = cards.filter((c) => c.publishedVersion !== null).length;
  const noStepsCount = cards.filter((c) => !c.steps || c.steps.length === 0).length;
  const draftsCount = cards.filter((c) => c.publishedVersion === null).length;

  // Filter & Sort Logic
  const filteredCards = useMemo(() => {
    let result = [...cards];

    // KPI quick filter
    if (kpiFilter === 'PUBLISHED') {
      result = result.filter((c) => c.publishedVersion !== null);
    } else if (kpiFilter === 'NO_STEPS') {
      result = result.filter((c) => !c.steps || c.steps.length === 0);
    } else if (kpiFilter === 'DRAFTS') {
      result = result.filter((c) => c.publishedVersion === null);
    }

    // Category filter
    if (selectedCategory !== 'ALL') {
      result = result.filter((c) => getCategoryCode(c) === selectedCategory);
    }

    // Audience filter
    if (audienceFilter !== 'ALL') {
      result = result.filter((c) => c.audience === audienceFilter);
    }

    // Time Type filter
    if (timeTypeFilter !== 'ALL') {
      result = result.filter((c) => c.timeType === timeTypeFilter);
    }

    // Search query
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (c) =>
          (c.code && c.code.toLowerCase().includes(q)) ||
          (c.titleAr && c.titleAr.toLowerCase().includes(q)) ||
          (c.category && c.category.toLowerCase().includes(q)),
      );
    }

    // Sorting
    result.sort((a, b) => {
      let valA: string | number = '';
      let valB: string | number = '';

      if (sortBy === 'code') {
        valA = a.code || '';
        valB = b.code || '';
      } else if (sortBy === 'titleAr') {
        valA = a.titleAr || '';
        valB = b.titleAr || '';
      } else if (sortBy === 'category') {
        valA = a.category || '';
        valB = b.category || '';
      } else if (sortBy === 'version') {
        valA = a.version;
        valB = b.version;
      } else {
        valA = a.id;
        valB = b.id;
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [cards, kpiFilter, selectedCategory, audienceFilter, timeTypeFilter, search, sortBy, sortOrder]);

  const toggleSort = (col: 'code' | 'titleAr' | 'category' | 'version') => {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('asc');
    }
  };

  const quickFilterOptions = useMemo(
    () => [
      { id: 'ALL', label: 'الكل' },
      ...distinctCategoryCodes.map((cat) => ({ id: cat, label: cat })),
    ],
    [distinctCategoryCodes],
  );

  const groupedCards = useMemo<ListPageGroup<ReferenceCardDto>[] | undefined>(() => {
    if (!groupByCategory) return undefined;
    const map = new Map<string, { label: string; items: ReferenceCardDto[] }>();
    for (const card of filteredCards) {
      const code = getCategoryCode(card);
      const label = card.categoryLookup?.nameAr || card.category || code;
      const existing = map.get(code);
      if (existing) existing.items.push(card);
      else map.set(code, { label, items: [card] });
    }
    return Array.from(map.entries()).map(([code, g]) => ({
      key: code,
      badge: code,
      label: g.label,
      items: g.items,
    }));
  }, [groupByCategory, filteredCards]);

  const cardColumns: ListPageColumn<ReferenceCardDto>[] = [
    {
      key: 'code',
      label: 'الرمز',
      sortable: true,
      width: '8rem',
      cellClassName: 'font-mono font-bold text-foreground whitespace-nowrap',
      render: (card) => (
        <span className="px-2.5 py-1 rounded-lg border border-border/70 font-mono text-xs font-bold text-foreground bg-muted/20">
          {card.code || '—'}
        </span>
      ),
    },
    {
      key: 'titleAr',
      label: 'العنوان',
      sortable: true,
      render: (card) => (
        <Link
          href={`/admin/cards/${card.id}`}
          className="font-bold text-xs text-foreground hover:text-primary transition-colors line-clamp-2 leading-relaxed"
        >
          {card.titleAr}
        </Link>
      ),
    },
    {
      key: 'category',
      label: 'الفئة',
      sortable: true,
      headerClassName: 'text-center w-24',
      cellClassName: 'text-center whitespace-nowrap',
      render: (card) => {
        const catCode = getCategoryCode(card);
        const catColors = CATEGORY_COLORS[catCode] || {
          bg: 'bg-muted/40',
          text: 'text-foreground',
          border: 'border-border',
        };
        return (
          <span
            className={cn(
              'px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold border inline-block',
              catColors.bg,
              catColors.text,
              catColors.border,
            )}
          >
            {catCode}
          </span>
        );
      },
    },
    {
      key: 'audience',
      label: 'الطور',
      headerClassName: 'text-center w-28',
      cellClassName: 'text-center whitespace-nowrap',
      render: (card) => (
        <span className="text-xs text-muted-foreground bg-muted/40 px-2 py-0.5 rounded-md border border-border/50">
          {AUDIENCE_NAMES[card.audience] || card.audience}
        </span>
      ),
    },
    {
      key: 'timeType',
      label: 'التوقيت',
      headerClassName: 'text-center w-28',
      cellClassName: 'text-center whitespace-nowrap',
      render: (card) =>
        card.timeType === TimeType.TEMPORARY ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80">
            <Clock className="size-3" />
            <span>مؤقت</span>
          </span>
        ) : card.timeType === TimeType.PERMANENT ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/80">
            <InfinityIcon className="size-3" />
            <span>دائم</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/80">
            <span>حسب الطلب</span>
          </span>
        ),
    },
    {
      key: 'steps',
      label: 'الخطوات',
      headerClassName: 'text-center w-28',
      cellClassName: 'text-center whitespace-nowrap',
      render: (card) => {
        const stepsCount = card.steps?.length || 0;
        return stepsCount === 0 ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium border border-dashed border-amber-300 bg-amber-50/50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-300">
            <span className="size-1.5 rounded-full bg-amber-500" />
            <span>0 خطوات</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            <ListTree className="size-3" />
            <span>
              {stepsCount} {stepsCount === 1 ? 'خطوة' : 'خطوات'}
            </span>
          </span>
        );
      },
    },
    {
      key: 'runMonth',
      label: 'شهر التنفيذ',
      headerClassName: 'text-center w-24',
      cellClassName: 'text-center whitespace-nowrap',
      render: (card) => (
        <span className="text-xs tabular-nums text-slate-600">
          {card.runMonth ? `الشهر ${card.runMonth}` : '—'}
        </span>
      ),
    },
    {
      key: 'runWeek',
      label: 'أسبوع التنفيذ',
      headerClassName: 'text-center w-24',
      cellClassName: 'text-center whitespace-nowrap',
      render: (card) => (
        <span className="text-xs tabular-nums text-slate-600">
          {card.runWeek ? `الأسبوع ${card.runWeek}` : '—'}
        </span>
      ),
    },
    {
      key: 'publishedVersion',
      label: 'حالة النشر والإصدار',
      headerClassName: 'text-center w-36',
      cellClassName: 'text-center whitespace-nowrap',
      render: (card) =>
        card.publishedVersion !== null ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            <span>منشور</span>
            <span className="font-mono text-[10px] opacity-75">
              v{card.publishedVersion || card.version}
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold">
            <span className="size-1.5 rounded-full bg-amber-500" />
            <span>مسودة</span>
            <span className="font-mono text-[10px] opacity-75">v{card.version}</span>
          </span>
        ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      headerClassName: 'text-center w-36',
      cellClassName: 'text-center whitespace-nowrap',
      render: (card) => {
        const isPublished = card.publishedVersion !== null;
        return (
          <ListPage.RowActions
            primary={
              !isPublished
                ? {
                    label: 'نشر',
                    tone: 'dark',
                    icon: <Send className="size-3" />,
                    onClick: () => {
                      setPublishCard(card);
                      setPublishNote('');
                      setPublishReport(null);
                    },
                  }
                : {
                    label: 'تعديل',
                    href: `/admin/cards/${card.id}`,
                    icon: <Edit3 className="size-3 text-slate-400" />,
                  }
            }
            menuItems={[
              ...(!isPublished
                ? [
                    {
                      label: 'تعديل البطاقة',
                      href: `/admin/cards/${card.id}`,
                      icon: <Edit3 className="size-3.5 text-slate-400" />,
                    },
                  ]
                : [
                    {
                      label: 'إعادة النشر / تحديث',
                      icon: <Send className="size-3.5 text-slate-400" />,
                      onClick: () => {
                        setPublishCard(card);
                        setPublishNote('');
                        setPublishReport(null);
                      },
                    },
                  ]),
              {
                label: 'أرشفة البطاقة',
                variant: 'danger' as const,
                icon: <Trash2 className="size-3.5" />,
                onClick: () => setArchiveCardId(card.id),
              },
            ]}
          />
        );
      },
    },
  ];

  const ADMIN_CARDS_PAGE_SIZE = 25;
  const paginatedCards = useMemo(() => {
    if (groupByCategory) return filteredCards;
    const start = (page - 1) * ADMIN_CARDS_PAGE_SIZE;
    return filteredCards.slice(start, start + ADMIN_CARDS_PAGE_SIZE);
  }, [filteredCards, page, groupByCategory]);

  return (
    <ListPage className="text-right pb-16">
      <ListPage.Header
        breadcrumbs={[{ label: 'الإدارة', href: '/admin' }, { label: 'البطاقات المرجعية' }]}
        title="البطاقات المرجعية"
        subtitle="إدارة ونشر البطاقات المرجعية الرسمية لمستشاري التوجيه وضبط خطواتها الإجرائية"
        actions={
          <>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-input bg-card hover:bg-muted text-xs font-semibold text-foreground transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Download className="size-3.5 text-muted-foreground" />
              <span>تصدير الدليل</span>
            </button>

            <Link
              href="/admin/cards/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground hover:bg-slate-800 text-xs font-bold transition-colors shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Plus className="size-4" />
              <span>بطاقة مرجعية جديدة</span>
            </Link>
          </>
        }
      />

      <ListPage.Alert message={msg} onDismiss={() => setMsg(null)} />

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="إجمالي البطاقات"
          value={totalCount}
          loading={loading}
          tone="slate"
          active={kpiFilter === 'ALL'}
          onClick={() => setKpiFilter('ALL')}
          badge={
            <span className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground bg-muted/40 px-2 py-0.5 rounded-lg border border-border/50">
              <span className="size-2 rounded-full bg-primary" />
              الكل
            </span>
          }
        />
        <ListPage.KpiCard
          label="بطاقات منشورة"
          value={publishedCount}
          loading={loading}
          tone="emerald"
          active={kpiFilter === 'PUBLISHED'}
          onClick={() => setKpiFilter(kpiFilter === 'PUBLISHED' ? 'ALL' : 'PUBLISHED')}
          icon={<CheckCircle2 className="size-4" />}
        />
        <ListPage.KpiCard
          label="بدون خطوات إجرائية"
          value={noStepsCount}
          loading={loading}
          tone="amber"
          active={kpiFilter === 'NO_STEPS'}
          onClick={() => setKpiFilter(kpiFilter === 'NO_STEPS' ? 'ALL' : 'NO_STEPS')}
          icon={<ListTree className="size-4" />}
        />
        <ListPage.KpiCard
          label="مسودات ومؤرشفة"
          value={draftsCount}
          loading={loading}
          tone="slate"
          active={kpiFilter === 'DRAFTS'}
          onClick={() => setKpiFilter(kpiFilter === 'DRAFTS' ? 'ALL' : 'DRAFTS')}
          icon={<Archive className="size-4" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="بحث في البطاقات المرجعية أو الرمز أو الفئة..."
          quickFilters={quickFilterOptions}
          activeQuickFilter={selectedCategory}
          onQuickFilterChange={(id) => {
            setSelectedCategory((prev) => (prev === id && id !== 'ALL' ? 'ALL' : id));
            setPage(1);
          }}
          filtersSlot={
            <div className="flex items-center gap-2">
              <select
                value={audienceFilter}
                onChange={(e) => {
                  setAudienceFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="تصفية حسب الطور"
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs focus:outline-none focus:ring-2 focus:ring-slate-400/30 cursor-pointer"
              >
                <option value="ALL">كل الأطوار</option>
                <option value="SECONDARY">ثانوي</option>
                <option value="MIDDLE">متوسط</option>
                <option value="PRIMARY">ابتدائي</option>
              </select>

              <select
                value={timeTypeFilter}
                onChange={(e) => {
                  setTimeTypeFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="تصفية حسب التوقيت"
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs focus:outline-none focus:ring-2 focus:ring-slate-400/30 cursor-pointer"
              >
                <option value="ALL">كل التوقيتات</option>
                <option value={TimeType.PERMANENT}>دائم (طوال السنة)</option>
                <option value={TimeType.TEMPORARY}>مؤقت (محدد بزمن)</option>
                <option value={TimeType.ON_ORDER}>حسب الطلب</option>
              </select>
            </div>
          }
          groupByToggle={{
            label: 'تجميع حسب الفئة',
            active: groupByCategory,
            onToggle: () => setGroupByCategory((prev) => !prev),
          }}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          availableViews={['list', 'kanban']}
        />

        {viewMode === 'kanban' ? (
          <ListPage.Kanban
            items={paginatedCards}
            groups={groupedCards}
            getItemKey={(c) => c.id}
            loading={loading}
            loadingMessage="جاري تحميل البطاقات المرجعية…"
            emptyMessage="لا توجد بطاقات مرجعية مطابقة."
            emptyDescription="قم بتعديل شروط البحث أو الفلاتر، أو أنشئ بطاقة مرجعية جديدة."
            renderCard={(card) => {
              const catCode = getCategoryCode(card);
              const catColors = CATEGORY_COLORS[catCode] || {
                bg: 'bg-muted/40',
                text: 'text-foreground',
                border: 'border-border',
              };
              const isPublished = card.publishedVersion !== null;
              const stepsCount = card.steps?.length || 0;

              return (
                <div className="p-5 rounded-2xl border border-slate-200/80 bg-white hover:border-slate-400 transition-colors shadow-2xs flex flex-col justify-between space-y-4 h-full">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-lg border border-border/70 font-mono text-xs font-bold text-foreground bg-muted/20">
                        {card.code || '—'}
                      </span>
                      {isPublished ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                          <span className="size-1.5 rounded-full bg-emerald-500" />
                          <span>منشور</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold">
                          <span className="size-1.5 rounded-full bg-amber-500" />
                          <span>مسودة</span>
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/admin/cards/${card.id}`}
                      className="font-bold text-sm text-foreground hover:text-primary transition-colors line-clamp-2 block leading-snug"
                    >
                      {card.titleAr}
                    </Link>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-md font-mono text-[11px] font-bold border',
                          catColors.bg,
                          catColors.text,
                          catColors.border,
                        )}
                      >
                        {catCode}
                      </span>
                      <span className="text-[11px] text-muted-foreground bg-muted/40 px-2 py-0.5 rounded-md border border-border/50">
                        {AUDIENCE_NAMES[card.audience] || card.audience}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">
                      {stepsCount} {stepsCount === 1 ? 'خطوة' : 'خطوات'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/admin/cards/${card.id}`}
                        className="px-3 py-1 rounded-lg border border-input bg-card hover:bg-muted text-xs font-semibold text-foreground transition-colors"
                      >
                        تعديل
                      </Link>
                      {!isPublished && (
                        <button
                          type="button"
                          onClick={() => {
                            setPublishCard(card);
                            setPublishNote('');
                            setPublishReport(null);
                          }}
                          className="px-3 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-xs font-bold transition-colors"
                        >
                          نشر
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            }}
          />
        ) : (
          <ListPage.Table
            columns={cardColumns}
            items={paginatedCards}
            groups={groupedCards}
            getRowKey={(c) => c.id}
            loading={loading}
            loadingMessage="جاري تحميل البطاقات المرجعية…"
            emptyMessage="لا توجد بطاقات مرجعية مطابقة."
            emptyDescription="قم بتعديل شروط البحث أو الفلاتر، أو أنشئ بطاقة مرجعية جديدة."
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(col) => toggleSort(col as 'code' | 'titleAr' | 'category' | 'version')}
          />
        )}

        {!groupByCategory && (
          <ListPage.Pagination
            page={page}
            limit={ADMIN_CARDS_PAGE_SIZE}
            total={filteredCards.length}
            onPageChange={setPage}
          />
        )}
      </ListPage.Card>

      {/* 5. Archive Confirm Dialog */}
      <OdooConfirmDialog
        open={archiveCardId !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveCardId(null);
        }}
        variant="danger"
        title="تأكيد أرشفة البطاقة المرجعية"
        description="هل أنت متأكد من رغبتك في أرشفة هذه البطاقة؟ ستتم إزالتها من الدليل النشط ويمكن استرجاعها لاحقاً."
        confirmLabel={archiving ? 'جاري الأرشفة…' : 'تأكيد الأرشفة'}
        onConfirm={handleArchive}
      />

      {/* 6. Publish Modal */}
      {publishCard && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-right" dir="rtl">
            {/* Header */}
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                  🚀
                </div>
                <div>
                  <h3 className="text-lg font-bold text-foreground">
                    نشر البطاقة: {publishCard.titleAr}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    الإصدار الحالي: v{publishCard.version} · رمز البطاقة: {publishCard.code}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPublishCard(null)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            {publishReport ? (
              <div className="p-6 space-y-4">
                <div className="p-4 rounded-xl bg-emerald-500/10 text-emerald-800 border border-emerald-500/20 text-sm">
                  ✓ تم نشر البطاقة بنجاح!
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li>نُسخت إلى: {publishReport.copied} مستشار</li>
                    <li>أُرسل إشعار إلى: {publishReport.notified} مستشار</li>
                    <li>تم تخطي: {publishReport.skipped} مستشار</li>
                  </ul>
                </div>
                <div className="flex justify-end pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setPublishCard(null)}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-primary text-primary-foreground px-5 text-xs font-semibold hover:bg-primary/90 transition-colors shadow-xs"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePublishSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
                <div className="px-6 py-6 space-y-5 overflow-y-auto flex-1 min-h-0">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      ملاحظة الإصدار (تظهر في سجل التغييرات) <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: إضافة خطوة تحميل استمارة الرغبات"
                      value={publishNote}
                      onChange={(e) => setPublishNote(e.target.value)}
                      className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                  </div>

                  <div className="space-y-3 pt-2">
                    <label className="text-xs font-semibold text-foreground">الفئة المستهدفة بالنشر:</label>
                    <div className="space-y-2 text-sm bg-muted/20 p-4 rounded-xl border border-border">
                      <label className="flex items-center gap-2 cursor-pointer text-foreground">
                        <input
                          type="radio"
                          name="targetKind"
                          checked={targetKind === 'ALL'}
                          onChange={() => setTargetKind('ALL')}
                        />
                        <span>جميع المستشارين المشتركين في المنصة</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer text-foreground">
                        <input
                          type="radio"
                          name="targetKind"
                          checked={targetKind === 'SCHOOL_TYPE'}
                          onChange={() => setTargetKind('SCHOOL_TYPE')}
                        />
                        <span>حسب الطور التعليمي للمؤسسة</span>
                      </label>

                      {targetKind === 'SCHOOL_TYPE' && (
                        <div className="pr-6 pt-1">
                          <select
                            value={targetSchoolType}
                            onChange={(e) => setTargetSchoolType(e.target.value as SchoolType)}
                            className="flex h-9 rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          >
                            <option value={SchoolType.PRIMARY}>الابتدائي</option>
                            <option value={SchoolType.MIDDLE}>المتوسط</option>
                            <option value={SchoolType.SECONDARY}>الثانوي</option>
                          </select>
                        </div>
                      )}

                      <label className="flex items-center gap-2 cursor-pointer text-foreground">
                        <input
                          type="radio"
                          name="targetKind"
                          checked={targetKind === 'ADVISERS'}
                          onChange={() => setTargetKind('ADVISERS')}
                        />
                        <span>مستشارون محددون (معرّفات)</span>
                      </label>

                      {targetKind === 'ADVISERS' && (
                        <div className="pr-6 pt-1">
                          <input
                            type="text"
                            placeholder="أدخل معرّفات المستخدمين مفصولة بفاصلة: 1, 2, 5"
                            value={targetUserIds}
                            onChange={(e) => setTargetUserIds(e.target.value)}
                            className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-border bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                  <span className="text-xs text-muted-foreground text-center sm:text-start">
                    سيتم إرسال إشعارات فورية لجميع المستشارين المستهدفين.
                  </span>
                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <button
                      type="button"
                      onClick={() => setPublishCard(null)}
                      className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={publishing || !publishNote.trim()}
                      className="inline-flex h-9 items-center justify-center rounded-lg bg-primary text-primary-foreground px-5 text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-xs"
                    >
                      {publishing ? 'جاري النشر…' : 'تأكيد النشر'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </ListPage>
  );
}
