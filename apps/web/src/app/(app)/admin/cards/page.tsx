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
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Filter,
  Infinity as InfinityIcon,
  Layers,
  LayoutGrid,
  List,
  ListTree,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { OdooEmptyState } from '@/components/odoo/inputs';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';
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
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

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
    apiFetch<ReferenceCardDto[]>('/admin/cards')
      .then((data) => {
        setCards(Array.isArray(data) ? data : []);
      })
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
      await apiFetch(`/admin/cards/${archiveCardId}/archive`, { method: 'POST' });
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
      const rep = await apiFetch<PublishReport>(`/admin/cards/${publishCard.id}/publish`, {
        method: 'POST',
        body: JSON.stringify({ noteAr: publishNote, target }),
      });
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

  // Grouped cards when groupByCategory is true
  const groupedCards = useMemo(() => {
    if (!groupByCategory) return null;
    const map = new Map<string, ReferenceCardDto[]>();
    filteredCards.forEach((c) => {
      const catCode = getCategoryCode(c);
      const list = map.get(catCode) || [];
      list.push(c);
      map.set(catCode, list);
    });
    return map;
  }, [groupByCategory, filteredCards]);

  const toggleSort = (col: 'code' | 'titleAr' | 'category' | 'version') => {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('asc');
    }
  };

  return (
    <div className="space-y-6 text-right pb-16" dir="rtl">
      {/* 1. Header (Matching Design) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
            <Link href="/admin" className="hover:text-foreground transition-colors">
              الإدارة
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium">البطاقات المرجعية</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            البطاقات المرجعية
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            إدارة ونشر البطاقات المرجعية الرسمية لمستشاري التوجيه وضبط خطواتها الإجرائية
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 shrink-0">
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
        </div>
      </div>

      {/* 2. KPI Metrics Cards (4 in a row) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Cards */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setKpiFilter('ALL')}
          onKeyDown={(e) => e.key === 'Enter' && setKpiFilter('ALL')}
          className={cn(
            'p-4 rounded-2xl border bg-card transition-colors shadow-2xs flex items-center justify-between cursor-pointer',
            kpiFilter === 'ALL'
              ? 'border-primary ring-2 ring-primary/10 bg-primary/5'
              : 'border-border/80 hover:border-border',
          )}
        >
          <div>
            <span className="text-xs font-semibold text-muted-foreground block mb-1">
              إجمالي البطاقات
            </span>
            <span className="text-3xl font-extrabold text-foreground tabular-nums">
              {totalCount}
            </span>
          </div>
          <div className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground bg-muted/40 px-2 py-1 rounded-lg border border-border/50">
            <span className="size-2 rounded-full bg-primary" />
            <span>الكل</span>
          </div>
        </div>

        {/* Card 2: Published Cards */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setKpiFilter(kpiFilter === 'PUBLISHED' ? 'ALL' : 'PUBLISHED')}
          onKeyDown={(e) => e.key === 'Enter' && setKpiFilter(kpiFilter === 'PUBLISHED' ? 'ALL' : 'PUBLISHED')}
          className={cn(
            'p-4 rounded-2xl border bg-card transition-colors shadow-2xs flex items-center justify-between cursor-pointer',
            kpiFilter === 'PUBLISHED'
              ? 'border-emerald-500 ring-2 ring-emerald-500/10 bg-emerald-500/5'
              : 'border-border/80 hover:border-border',
          )}
        >
          <div>
            <span className="text-xs font-semibold text-muted-foreground block mb-1">
              بطاقات منشورة
            </span>
            <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {publishedCount}
            </span>
          </div>
          <div className="size-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="size-5" />
          </div>
        </div>

        {/* Card 3: Without Steps */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setKpiFilter(kpiFilter === 'NO_STEPS' ? 'ALL' : 'NO_STEPS')}
          onKeyDown={(e) => e.key === 'Enter' && setKpiFilter(kpiFilter === 'NO_STEPS' ? 'ALL' : 'NO_STEPS')}
          className={cn(
            'p-4 rounded-2xl border bg-card transition-colors shadow-2xs flex items-center justify-between cursor-pointer',
            kpiFilter === 'NO_STEPS'
              ? 'border-amber-500 ring-2 ring-amber-500/10 bg-amber-500/5'
              : 'border-border/80 hover:border-border',
          )}
        >
          <div>
            <span className="text-xs font-semibold text-muted-foreground block mb-1">
              بدون خطوات إجرائية
            </span>
            <span className="text-3xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
              {noStepsCount}
            </span>
          </div>
          <div className="size-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <ListTree className="size-5" />
          </div>
        </div>

        {/* Card 4: Drafts & Archived */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setKpiFilter(kpiFilter === 'DRAFTS' ? 'ALL' : 'DRAFTS')}
          onKeyDown={(e) => e.key === 'Enter' && setKpiFilter(kpiFilter === 'DRAFTS' ? 'ALL' : 'DRAFTS')}
          className={cn(
            'p-4 rounded-2xl border bg-card transition-colors shadow-2xs flex items-center justify-between cursor-pointer',
            kpiFilter === 'DRAFTS'
              ? 'border-slate-500 ring-2 ring-slate-500/10 bg-muted/40'
              : 'border-border/80 hover:border-border',
          )}
        >
          <div>
            <span className="text-xs font-semibold text-muted-foreground block mb-1">
              مسودات ومؤرشفة
            </span>
            <span className="text-3xl font-extrabold text-foreground tabular-nums">
              {draftsCount}
            </span>
          </div>
          <div className="size-9 rounded-xl bg-muted text-muted-foreground flex items-center justify-center">
            <Archive className="size-5" />
          </div>
        </div>
      </div>

      {/* 3. Filter & Control Toolbar */}
      <div className="rounded-2xl border border-border/80 bg-card p-3 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        {/* Right side: Search & Category Pills */}
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          {/* Search Box */}
          <div className="flex items-center h-9 rounded-xl border border-input bg-background px-3 shadow-2xs focus-within:ring-2 focus-within:ring-ring w-full sm:w-64 md:w-72 transition">
            <Search className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0 me-2.5 pointer-events-none" />
            <input
              type="text"
              role="searchbox"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث في البطاقات المرجعية أو الرمز أو الفئة..."
              className="w-full h-full bg-transparent border-0 p-0 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-0"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="h-4 w-4 rounded flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0 ms-1"
              >
                <X className="size-3" />
              </button>
            )}
          </div>

          {/* Category Quick Filter Pills */}
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-bold transition shadow-2xs',
                selectedCategory === 'ALL'
                  ? 'bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground'
                  : 'bg-muted/40 hover:bg-muted text-muted-foreground',
              )}
            >
              الكل
            </button>
            {distinctCategoryCodes.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(selectedCategory === cat ? 'ALL' : cat)}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition shadow-2xs',
                  selectedCategory === cat
                    ? 'bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground'
                    : 'bg-muted/40 hover:bg-muted text-muted-foreground',
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Left side: Dropdown Selects & View Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Audience Filter */}
          <select
            value={audienceFilter}
            onChange={(e) => setAudienceFilter(e.target.value)}
            className="h-9 px-3 rounded-xl border border-input bg-card text-xs font-semibold text-foreground hover:bg-muted/40 transition shadow-2xs focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer"
          >
            <option value="ALL">كل الأطوار</option>
            <option value="SECONDARY">ثانوي</option>
            <option value="MIDDLE">متوسط</option>
            <option value="PRIMARY">ابتدائي</option>
          </select>

          {/* TimeType Filter */}
          <select
            value={timeTypeFilter}
            onChange={(e) => setTimeTypeFilter(e.target.value)}
            className="h-9 px-3 rounded-xl border border-input bg-card text-xs font-semibold text-foreground hover:bg-muted/40 transition shadow-2xs focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer"
          >
            <option value="ALL">كل التوقيتات</option>
            <option value={TimeType.PERMANENT}>دائم (طوال السنة)</option>
            <option value={TimeType.TEMPORARY}>مؤقت (محدد بزمن)</option>
            <option value={TimeType.ON_ORDER}>حسب الطلب</option>
          </select>

          {/* Group by category toggle */}
          <button
            type="button"
            onClick={() => setGroupByCategory((prev) => !prev)}
            className={cn(
              'inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-input text-xs font-semibold transition shadow-2xs',
              groupByCategory
                ? 'bg-primary/10 text-primary border-primary/30 font-bold'
                : 'bg-card text-foreground hover:bg-muted/40',
            )}
          >
            <Layers className="size-3.5 text-muted-foreground" />
            <span className="hidden sm:inline">تجميع حسب الفئة</span>
          </button>

          {/* View mode switcher */}
          <div className="flex items-center rounded-xl border border-input bg-muted/30 p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="عرض جدولي"
              className={cn(
                'p-1.5 rounded-lg transition',
                viewMode === 'list'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <List className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="عرض شبكي"
              className={cn(
                'p-1.5 rounded-lg transition',
                viewMode === 'grid'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <LayoutGrid className="size-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 4. Table / Content Section */}
      {loading ? (
        <div className="p-16 text-center text-muted-foreground text-sm bg-card rounded-2xl border border-border/80">
          جاري تحميل البطاقات المرجعية…
        </div>
      ) : filteredCards.length === 0 ? (
        <OdooEmptyState
          title="لا توجد بطاقات مرجعية مطابقة."
          description="قم بتعديل شروط البحث أو الفلاتر، أو أنشئ بطاقة مرجعية جديدة."
          actionLabel="+ بطاقة مرجعية جديدة"
          onAction={() => window.location.assign('/admin/cards/new')}
        />
      ) : viewMode === 'list' ? (
        <div className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="border-b border-border/80 bg-muted/40 text-muted-foreground text-[11px] font-bold">
                  <th
                    scope="col"
                    onClick={() => toggleSort('code')}
                    className="py-3 px-4 cursor-pointer hover:text-foreground transition select-none w-32"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>الرمز</span>
                      <ArrowUpDown className="size-3 opacity-60" />
                    </div>
                  </th>
                  <th
                    scope="col"
                    onClick={() => toggleSort('titleAr')}
                    className="py-3 px-4 cursor-pointer hover:text-foreground transition select-none min-w-[240px]"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>العنوان</span>
                      <ArrowUpDown className="size-3 opacity-60" />
                    </div>
                  </th>
                  <th
                    scope="col"
                    onClick={() => toggleSort('category')}
                    className="py-3 px-4 cursor-pointer hover:text-foreground transition select-none w-24 text-center"
                  >
                    <div className="flex items-center justify-center gap-1.5">
                      <span>الفئة</span>
                      <ArrowUpDown className="size-3 opacity-60" />
                    </div>
                  </th>
                  <th scope="col" className="py-3 px-4 text-center w-28">
                    الطور
                  </th>
                  <th scope="col" className="py-3 px-4 text-center w-28">
                    التوقيت
                  </th>
                  <th scope="col" className="py-3 px-4 text-center w-28">
                    الخطوات
                  </th>
                  <th scope="col" className="py-3 px-4 text-center w-36">
                    حالة النشر والإصدار
                  </th>
                  <th scope="col" className="py-3 px-4 text-center w-36">
                    الإجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredCards.map((card) => {
                  const catCode = getCategoryCode(card);
                  const catColors = CATEGORY_COLORS[catCode] || {
                    bg: 'bg-muted/40',
                    text: 'text-foreground',
                    border: 'border-border',
                  };
                  const isPublished = card.publishedVersion !== null;
                  const stepsCount = card.steps?.length || 0;

                  return (
                    <tr
                      key={card.id}
                      className="hover:bg-muted/30 transition-colors group/row"
                    >
                      {/* 1. Code */}
                      <td className="py-3.5 px-4 font-mono font-bold text-foreground whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-lg border border-border/70 font-mono text-xs font-bold text-foreground bg-muted/20">
                          {card.code || '—'}
                        </span>
                      </td>

                      {/* 2. Title */}
                      <td className="py-3.5 px-4">
                        <Link
                          href={`/admin/cards/${card.id}`}
                          className="font-bold text-xs text-foreground hover:text-primary transition-colors line-clamp-2 leading-relaxed"
                        >
                          {card.titleAr}
                        </Link>
                      </td>

                      {/* 3. Category Code */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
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
                      </td>

                      {/* 4. Audience */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className="text-xs text-muted-foreground bg-muted/40 px-2 py-0.5 rounded-md border border-border/50">
                          {AUDIENCE_NAMES[card.audience] || card.audience}
                        </span>
                      </td>

                      {/* 5. Time Type */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {card.timeType === TimeType.TEMPORARY ? (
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
                        )}
                      </td>

                      {/* 6. Steps Count */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {stepsCount === 0 ? (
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
                        )}
                      </td>

                      {/* 7. Publication Status & Version */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {isPublished ? (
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
                            <span className="font-mono text-[10px] opacity-75">
                              v{card.version}
                            </span>
                          </span>
                        )}
                      </td>

                      {/* 8. Actions */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Main Action Button */}
                          {!isPublished ? (
                            <button
                              type="button"
                              onClick={() => {
                                setPublishCard(card);
                                setPublishNote('');
                                setPublishReport(null);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground hover:bg-slate-800 text-xs font-bold transition shadow-2xs"
                            >
                              <Send className="size-3" />
                              <span>نشر</span>
                            </button>
                          ) : (
                            <Link
                              href={`/admin/cards/${card.id}`}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-input bg-card hover:bg-muted text-foreground text-xs font-semibold transition shadow-2xs"
                            >
                              <Edit3 className="size-3 text-muted-foreground" />
                              <span>تعديل</span>
                            </Link>
                          )}

                          {/* More Options Dropdown */}
                          <DropdownMenu dir="rtl">
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                aria-label="خيارات إضافية"
                                className="h-7 w-7 rounded-lg border border-input bg-card hover:bg-muted flex items-center justify-center text-muted-foreground transition shadow-2xs"
                              >
                                <MoreHorizontal className="size-3.5" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48 text-right">
                              {!isPublished ? (
                                <DropdownMenuItem asChild>
                                  <Link
                                    href={`/admin/cards/${card.id}`}
                                    className="flex items-center gap-2 cursor-pointer"
                                  >
                                    <Edit3 className="size-3.5 text-muted-foreground" />
                                    <span>تعديل البطاقة</span>
                                  </Link>
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  onClick={() => {
                                    setPublishCard(card);
                                    setPublishNote('');
                                    setPublishReport(null);
                                  }}
                                  className="flex items-center gap-2 cursor-pointer"
                                >
                                  <Send className="size-3.5 text-muted-foreground" />
                                  <span>إعادة النشر / تحديث</span>
                                </DropdownMenuItem>
                              )}

                              <DropdownMenuSeparator />

                              <DropdownMenuItem
                                onClick={() => setArchiveCardId(card.id)}
                                className="flex items-center gap-2 text-destructive focus:text-destructive cursor-pointer"
                              >
                                <Trash2 className="size-3.5" />
                                <span>أرشفة البطاقة</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Grid / Cards View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCards.map((card) => {
            const catCode = getCategoryCode(card);
            const catColors = CATEGORY_COLORS[catCode] || {
              bg: 'bg-muted/40',
              text: 'text-foreground',
              border: 'border-border',
            };
            const isPublished = card.publishedVersion !== null;
            const stepsCount = card.steps?.length || 0;

            return (
              <div
                key={card.id}
                className="p-5 rounded-2xl border border-border/80 bg-card hover:border-primary/40 transition shadow-2xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  {/* Top Bar: Code & Status */}
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-lg border border-border/70 font-mono text-xs font-bold text-foreground bg-muted/20">
                      {card.code || '—'}
                    </span>
                    {isPublished ? (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 text-xs font-semibold">
                        <span className="size-1.5 rounded-full bg-emerald-500" />
                        <span>منشور</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 text-xs font-semibold">
                        <span className="size-1.5 rounded-full bg-amber-500" />
                        <span>مسودة</span>
                      </span>
                    )}
                  </div>

                  {/* Title */}
                  <Link
                    href={`/admin/cards/${card.id}`}
                    className="font-bold text-sm text-foreground hover:text-primary transition-colors line-clamp-2 block leading-snug"
                  >
                    {card.titleAr}
                  </Link>

                  {/* Badges: Category & Audience */}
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
                    {card.timeType === TimeType.TEMPORARY ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80">
                        <Clock className="size-3" />
                        <span>مؤقت</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/80">
                        <InfinityIcon className="size-3" />
                        <span>دائم</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Footer: Steps & Action */}
                <div className="pt-3 border-t border-border/60 flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">
                    {stepsCount} {stepsCount === 1 ? 'خطوة' : 'خطوات'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/admin/cards/${card.id}`}
                      className="px-3 py-1 rounded-lg border border-input bg-card hover:bg-muted text-xs font-semibold text-foreground transition"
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
                        className="px-3 py-1 rounded-lg bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground hover:bg-slate-800 text-xs font-bold transition"
                      >
                        نشر
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
    </div>
  );
}
