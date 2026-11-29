'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AudienceDto,
  GeneralObjectiveDto,
  HumanToolDto,
  OfficialTextCategoryDto,
  OfficialTextDto,
  TcCategoryDto,
} from '@oriachad/shared';
import { toast } from '@/components/ui/use-toast';
import {
  type CardLookupKind,
  type CardLookupTypes,
  cardLookupsService,
} from '@/services/card-lookups.service';
import {
  Archive,
  Building2,
  ChevronDown,
  ChevronUp,
  ChevronsUpDown,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Tag,
  Target,
  UserCog,
  Users,
} from 'lucide-react';
import { getInitials } from '@/lib/utils';
import { ListPage, type ListPageColumn } from '@/components/list-page';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { OdooEmptyState, OdooInput } from '@/components/odoo/inputs';
import { OdooConfirmDialog, OdooHtml } from '@/components/odoo/widgets';

type LookupTab = 'categories' | 'audiences' | 'objectives' | 'human-tools' | 'official-texts' | 'sub-objectives';

/** The lookup table each tab edits (sub-objectives belong to general objectives). */
const TAB_KIND: Record<Exclude<LookupTab, 'sub-objectives'>, CardLookupKind> = {
  categories: 'tc-categories',
  audiences: 'audiences',
  objectives: 'general-objectives',
  'human-tools': 'human-tools',
  'official-texts': 'official-texts',
};

const PAGE_SIZE = 15;

export default function AdminCardLookupsPage() {
  const [activeTab, setActiveTab] = useState<LookupTab>('categories');
  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState('all');
  const [officialTextCategoryFilter, setOfficialTextCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState('default');
  const [tableSort, setTableSort] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  const [page, setPage] = useState(1);
  const [collapsedObjectiveIds, setCollapsedObjectiveIds] = useState<Set<number>>(new Set());

  // Lists
  const [categories, setCategories] = useState<TcCategoryDto[]>([]);
  const [audiences, setAudiences] = useState<AudienceDto[]>([]);
  const [objectives, setObjectives] = useState<GeneralObjectiveDto[]>([]);
  const [humanTools, setHumanTools] = useState<HumanToolDto[]>([]);
  const [officialTexts, setOfficialTexts] = useState<OfficialTextDto[]>([]);
  const [officialTextCategories, setOfficialTextCategories] = useState<OfficialTextCategoryDto[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State for Add / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [modalTab, setModalTab] = useState<LookupTab>('categories');
  const [saving, setSaving] = useState(false);

  // Sub-objective Modal State
  const [subObjectiveModalOpen, setSubObjectiveModalOpen] = useState(false);
  const [subObjectiveParentId, setSubObjectiveParentId] = useState<number | null>(null);
  const [subObjectiveEditingId, setSubObjectiveEditingId] = useState<number | null>(null);
  const [subObjectiveContentAr, setSubObjectiveContentAr] = useState('');

  // Form Fields
  const [nameAr, setNameAr] = useState('');
  const [code, setCode] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [contentAr, setContentAr] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [address, setAddress] = useState('');
  const [number, setNumber] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [date, setDate] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [fileUrl, setFileUrl] = useState('');
  const [descriptionHtml, setDescriptionHtml] = useState('');

  // Archive State
  const [archiveTarget, setArchiveTarget] = useState<{ tab: LookupTab; id: number } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'categories') {
        setCategories(await cardLookupsService.list('tc-categories', search));
      } else if (activeTab === 'audiences') {
        setAudiences(await cardLookupsService.list('audiences', search));
      } else if (activeTab === 'objectives') {
        setObjectives(await cardLookupsService.list('general-objectives', search));
      } else if (activeTab === 'human-tools') {
        setHumanTools(await cardLookupsService.list('human-tools', search));
      } else if (activeTab === 'official-texts') {
        const [texts, cats] = await Promise.all([
          cardLookupsService.list('official-texts', search),
          cardLookupsService.officialTextCategories(),
        ]);
        setOfficialTexts(texts);
        setOfficialTextCategories(cats);
      }
    } catch (err: unknown) {
      toast({
        title: 'خطأ في التحميل',
        description: err instanceof Error ? err.message : 'فشل تحميل البيانات',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [activeTab, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingId(null);
    setModalTab(activeTab);
    setNameAr('');
    setCode('');
    setNameEn('');
    setContentAr('');
    setFirstName('');
    setLastName('');
    setAddress('');
    setNumber('');
    setTitleAr('');
    setDate(new Date().toISOString().split('T')[0] ?? '');
    setCategoryId(officialTextCategories[0]?.id ?? '');
    setFileUrl('');
    setDescriptionHtml('');
    setModalOpen(true);
  };

  const openEditModal = (item: Record<string, unknown>) => {
    setEditingId(Number(item.id));
    setModalTab(activeTab);
    if (activeTab === 'categories') {
      setNameAr((item.nameAr as string) || '');
      setCode((item.code as string) || '');
      setNameEn((item.nameEn as string) || '');
    } else if (activeTab === 'audiences') {
      setNameAr((item.nameAr as string) || '');
    } else if (activeTab === 'objectives') {
      setContentAr((item.contentAr as string) || '');
    } else if (activeTab === 'human-tools') {
      setFirstName((item.firstName as string) || '');
      setLastName((item.lastName as string) || '');
      setAddress((item.address as string) || '');
    } else if (activeTab === 'official-texts') {
      setNumber((item.number as string) || '');
      setTitleAr((item.titleAr as string) || '');
      setDate((item.date as string) || '');
      setCategoryId(item.categoryId ? Number(item.categoryId) : '');
      setFileUrl((item.fileUrl as string) || '');
      setDescriptionHtml((item.descriptionHtml as string) || '');
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      // Create, or update the row being edited — one typed call per lookup kind.
      const upsert = <K extends CardLookupKind>(
        kind: K,
        input: CardLookupTypes[K]['create'] & CardLookupTypes[K]['update'],
      ) =>
        editingId
          ? cardLookupsService.update(kind, editingId, input)
          : cardLookupsService.create(kind, input);

      if (modalTab === 'categories') {
        await upsert('tc-categories', { nameAr, code, nameEn });
      } else if (modalTab === 'audiences') {
        await upsert('audiences', { nameAr });
      } else if (modalTab === 'objectives') {
        await upsert('general-objectives', { contentAr });
      } else if (modalTab === 'human-tools') {
        await upsert('human-tools', { firstName, lastName, address: address || null });
      } else if (modalTab === 'official-texts') {
        await upsert('official-texts', {
          number,
          titleAr,
          date,
          categoryId: Number(categoryId),
          fileUrl: fileUrl.trim() || null,
          descriptionHtml: descriptionHtml.trim() || null,
        });
      }

      toast({
        title: 'تم الحفظ بنجاح',
        description: editingId ? 'تم تحديث البيانات.' : 'تمت إضافة البيانات الجديدة.',
      });
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطأ في الحفظ',
        description: err instanceof Error ? err.message : 'تعذر حفظ البيانات.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSubObjective = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (subObjectiveEditingId) {
        await cardLookupsService.updateSubObjective(subObjectiveEditingId, {
          contentAr: subObjectiveContentAr,
        });
      } else if (subObjectiveParentId) {
        await cardLookupsService.createSubObjective(subObjectiveParentId, {
          contentAr: subObjectiveContentAr,
        });
      }
      toast({
        title: 'تم الحفظ بنجاح',
        description: subObjectiveEditingId ? 'تم تحديث الهدف الفرعي.' : 'تمت إضافة الهدف الفرعي.',
      });
      setSubObjectiveModalOpen(false);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطأ في الحفظ',
        description: err instanceof Error ? err.message : 'تعذر حفظ الهدف الفرعي.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      await cardLookupsService.archive(
        archiveTarget.tab === 'sub-objectives' ? 'sub-objectives' : TAB_KIND[archiveTarget.tab],
        archiveTarget.id,
      );
      toast({ title: 'تمت الأرشفة', description: 'تمت أرشفة العنصر بنجاح.' });
      setArchiveTarget(null);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطأ في الأرشفة',
        description: err instanceof Error ? err.message : 'تعذر أرشفة العنصر.',
        variant: 'destructive',
      });
    }
  };

  // Column definitions
  const renderActionsCell = (row: { id: number } & Record<string, unknown>) => (
    <div className="flex items-center justify-end gap-1.5">
      <button
        type="button"
        onClick={() => openEditModal(row)}
        className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-primary transition-colors"
        title="تعديل"
      >
        <Pencil className="size-3" aria-hidden="true" />
        <span>تعديل</span>
      </button>
      <button
        type="button"
        onClick={() => setArchiveTarget({ tab: activeTab, id: row.id })}
        className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive transition-colors"
        title="أرشفة"
      >
        <Archive className="size-3" aria-hidden="true" />
        <span>أرشفة</span>
      </button>
    </div>
  );

  const categoryColumns: ListPageColumn<TcCategoryDto>[] = [
    {
      key: 'nameAr',
      label: 'اسم التصنيف',
      sortable: true,
      render: (c) => <span className="font-semibold text-foreground">{c.nameAr}</span>,
    },
    {
      key: 'code',
      label: 'الرمز',
      sortable: true,
      width: '140px',
      render: (c) => (
        <span className="inline-flex items-center rounded-md border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
          {c.code}
        </span>
      ),
    },
    {
      key: 'nameEn',
      label: 'الاسم باللاتينية',
      sortable: true,
      render: (c) => <span className="text-muted-foreground">{c.nameEn || '—'}</span>,
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      width: '160px',
      headerClassName: 'text-end',
      cellClassName: 'text-end',
      render: (c) => renderActionsCell(c as unknown as { id: number } & Record<string, unknown>),
    },
  ];

  const audienceColumns: ListPageColumn<AudienceDto>[] = [
    {
      key: 'nameAr',
      label: 'الفئة المستهدفة',
      sortable: true,
      render: (a) => <span className="font-semibold text-foreground">{a.nameAr}</span>,
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      width: '160px',
      headerClassName: 'text-end',
      cellClassName: 'text-end',
      render: (a) => renderActionsCell(a as unknown as { id: number } & Record<string, unknown>),
    },
  ];

  const humanToolColumns: ListPageColumn<HumanToolDto>[] = [
    {
      key: 'lastName',
      label: 'اللقب والاسم',
      sortable: true,
      render: (h) => (
        <div className="flex items-center gap-2.5">
          <span className="size-8 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
            {getInitials(`${h.lastName} ${h.firstName}`)}
          </span>
          <div className="min-w-0">
            <span className="font-semibold text-foreground">{h.lastName}</span>{' '}
            <span className="text-xs text-muted-foreground">({h.firstName})</span>
          </div>
        </div>
      ),
    },
    {
      key: 'address',
      label: 'العنوان / الوظيفة',
      sortable: true,
      render: (h) =>
        h.address ? (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-muted/50 px-2.5 py-1 text-xs font-medium text-foreground">
            <Building2 className="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
            <span>{h.address}</span>
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      width: '160px',
      headerClassName: 'text-end',
      cellClassName: 'text-end',
      render: (h) => renderActionsCell(h as unknown as { id: number } & Record<string, unknown>),
    },
  ];

  const OFFICIAL_CATEGORY_PILL_CLASSES = [
    'bg-sky-50 text-sky-700 border-sky-200/80',
    'bg-violet-50 text-violet-700 border-violet-200/80',
    'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    'bg-amber-50 text-amber-700 border-amber-200/80',
  ];

  const officialTextColumns: ListPageColumn<OfficialTextDto>[] = [
    {
      key: 'number',
      label: 'رقم النص',
      sortable: true,
      width: '140px',
      render: (ot) => (
        <span className="inline-flex items-center rounded-full border border-border bg-muted/60 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
          {ot.number}
        </span>
      ),
    },
    {
      key: 'titleAr',
      label: 'عنوان النص',
      sortable: true,
      render: (ot) => <span className="font-semibold text-foreground">{ot.titleAr}</span>,
    },
    {
      key: 'date',
      label: 'تاريخ الصدور',
      sortable: true,
      width: '130px',
      render: (ot) => <span className="tabular-nums text-xs text-muted-foreground">{ot.date}</span>,
    },
    {
      key: 'category',
      label: 'الصنف',
      width: '180px',
      render: (ot) => {
        const catName = (ot as OfficialTextDto & { category?: { nameAr?: string } }).category?.nameAr;
        const pillClass =
          OFFICIAL_CATEGORY_PILL_CLASSES[(ot.categoryId ?? 0) % OFFICIAL_CATEGORY_PILL_CLASSES.length];
        return catName ? (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${pillClass}`}
          >
            {catName}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        );
      },
    },
    {
      key: 'fileUrl',
      label: 'الملف',
      width: '120px',
      render: (ot) =>
        ot.fileUrl ? (
          <a
            href={ot.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-primary hover:bg-muted transition-colors"
          >
            <ExternalLink className="size-3" aria-hidden="true" />
            <span>فتح الملف</span>
          </a>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      width: '160px',
      headerClassName: 'text-end',
      cellClassName: 'text-end',
      render: (ot) => renderActionsCell(ot as unknown as { id: number } & Record<string, unknown>),
    },
  ];

  const tabs: {
    id: Exclude<LookupTab, 'sub-objectives'>;
    label: string;
    icon: typeof Tag;
    count?: number;
    addLabel: string;
    searchPlaceholder: string;
  }[] = [
    {
      id: 'categories',
      label: 'تصنيفات البطاقات',
      icon: Tag,
      count: categories.length > 0 ? categories.length : undefined,
      addLabel: 'إضافة تصنيف جديد',
      searchPlaceholder: 'بحث باسم التصنيف أو الرمز (TCI, TCG)...',
    },
    {
      id: 'audiences',
      label: 'الفئات المستهدفة',
      icon: Users,
      count: audiences.length > 0 ? audiences.length : undefined,
      addLabel: 'إضافة فئة مستهدفة',
      searchPlaceholder: 'بحث في الفئات المستهدفة...',
    },
    {
      id: 'objectives',
      label: 'الأهداف العامة',
      icon: Target,
      count: objectives.length > 0 ? objectives.length : undefined,
      addLabel: 'إضافة هدف عام',
      searchPlaceholder: 'بحث في الأهداف العامة والفرعية...',
    },
    {
      id: 'human-tools',
      label: 'الوسائل البشرية',
      icon: UserCog,
      count: humanTools.length > 0 ? humanTools.length : undefined,
      addLabel: 'إضافة وسيلة بشرية',
      searchPlaceholder: 'بحث باللقب، الاسم أو الوظيفة...',
    },
    {
      id: 'official-texts',
      label: 'النصوص الرسمية',
      icon: FileText,
      count: officialTexts.length > 0 ? officialTexts.length : undefined,
      addLabel: 'إضافة نص رسمي',
      searchPlaceholder: 'بحث برقم النص، عنوانه أو صنفه...',
    },
  ];

  const activeTabConfig = tabs.find((t) => t.id === activeTab) ?? tabs[0]!;

  const emptyCreateButton = (label: string) => (
    <button
      type="button"
      onClick={openCreateModal}
      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
    >
      <Plus className="size-4" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );

  const sortItems = useCallback(
    <T,>(items: T[], getLabel: (item: T) => string, getDate?: (item: T) => string): T[] => {
      const copy = [...items];
      if (tableSort) {
        const dir = tableSort.direction === 'desc' ? -1 : 1;
        return copy.sort((a, b) => {
          const av = String((a as Record<string, unknown>)[tableSort.key] ?? '');
          const bv = String((b as Record<string, unknown>)[tableSort.key] ?? '');
          return dir * av.localeCompare(bv, 'ar');
        });
      }
      if (sortBy === 'default') return items;
      if (sortBy === 'date-desc' && getDate) {
        return copy.sort((a, b) => getDate(b).localeCompare(getDate(a)));
      }
      if (sortBy === 'date-asc' && getDate) {
        return copy.sort((a, b) => getDate(a).localeCompare(getDate(b)));
      }
      const dir = sortBy === 'desc' ? -1 : 1;
      return copy.sort((a, b) => dir * getLabel(a).localeCompare(getLabel(b), 'ar'));
    },
    [sortBy, tableSort],
  );

  const filteredCategories = useMemo(() => {
    const base =
      quickFilter === 'with-en'
        ? categories.filter((c) => Boolean(c.nameEn?.trim()))
        : quickFilter === 'without-en'
          ? categories.filter((c) => !c.nameEn?.trim())
          : categories;
    return sortItems(base, (c) => c.nameAr);
  }, [categories, quickFilter, sortItems]);

  const filteredAudiences = useMemo(
    () => sortItems(audiences, (a) => a.nameAr),
    [audiences, sortItems],
  );

  const filteredObjectives = useMemo(() => {
    const base =
      quickFilter === 'with-subs'
        ? objectives.filter((o) => (o.subObjectives?.length ?? 0) > 0)
        : quickFilter === 'without-subs'
          ? objectives.filter((o) => (o.subObjectives?.length ?? 0) === 0)
          : objectives;
    return sortItems(base, (o) => o.contentAr);
  }, [objectives, quickFilter, sortItems]);

  const filteredHumanTools = useMemo(() => {
    const base =
      quickFilter === 'with-address'
        ? humanTools.filter((h) => Boolean(h.address?.trim()))
        : quickFilter === 'without-address'
          ? humanTools.filter((h) => !h.address?.trim())
          : humanTools;
    return sortItems(base, (h) => `${h.lastName} ${h.firstName}`);
  }, [humanTools, quickFilter, sortItems]);

  const filteredOfficialTexts = useMemo(() => {
    const base = officialTextCategoryFilter
      ? officialTexts.filter((ot) => String(ot.categoryId) === officialTextCategoryFilter)
      : officialTexts;
    return sortItems(base, (ot) => ot.titleAr, (ot) => ot.date);
  }, [officialTexts, officialTextCategoryFilter, sortItems]);

  const quickFilters = useMemo(() => {
    if (activeTab === 'categories') {
      const withEn = categories.filter((c) => Boolean(c.nameEn?.trim())).length;
      return [
        { id: 'all', label: 'الكل', count: categories.length },
        { id: 'with-en', label: 'باسم لاتيني', count: withEn },
        { id: 'without-en', label: 'بدون اسم لاتيني', count: categories.length - withEn },
      ];
    }
    if (activeTab === 'objectives') {
      const withSubs = objectives.filter((o) => (o.subObjectives?.length ?? 0) > 0).length;
      return [
        { id: 'all', label: 'الكل', count: objectives.length },
        { id: 'with-subs', label: 'بأهداف فرعية', count: withSubs },
        { id: 'without-subs', label: 'بدون أهداف فرعية', count: objectives.length - withSubs },
      ];
    }
    if (activeTab === 'human-tools') {
      const withAddr = humanTools.filter((h) => Boolean(h.address?.trim())).length;
      return [
        { id: 'all', label: 'الكل', count: humanTools.length },
        { id: 'with-address', label: 'بها وظيفة / عنوان', count: withAddr },
        { id: 'without-address', label: 'بدون وظيفة', count: humanTools.length - withAddr },
      ];
    }
    return undefined;
  }, [activeTab, categories, objectives, humanTools]);

  const sortOptions = useMemo(() => {
    const base = [
      { value: 'default', label: 'الترتيب الافتراضي' },
      { value: 'asc', label: 'أبجدياً (أ - ي)' },
      { value: 'desc', label: 'أبجدياً (ي - أ)' },
    ];
    if (activeTab === 'official-texts') {
      return [
        ...base,
        { value: 'date-desc', label: 'الأحدث تاريخاً' },
        { value: 'date-asc', label: 'الأقدم تاريخاً' },
      ];
    }
    return base;
  }, [activeTab]);

  const hasActiveFilters =
    Boolean(search) || quickFilter !== 'all' || Boolean(officialTextCategoryFilter) || sortBy !== 'default';

  const resetFilters = () => {
    setSearch('');
    setQuickFilter('all');
    setOfficialTextCategoryFilter('');
    setSortBy('default');
    setTableSort(null);
    setPage(1);
  };

  const handleTableSort = (key: string, direction: 'asc' | 'desc') => {
    setTableSort({ key, direction });
    setPage(1);
  };

  const paginate = <T,>(items: T[]) => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const resetFilterButton = (
    <button
      type="button"
      onClick={resetFilters}
      className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-background px-4 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
    >
      إعادة تعيين الفلاتر
    </button>
  );

  const activeCount =
    activeTab === 'categories'
      ? filteredCategories.length
      : activeTab === 'audiences'
        ? filteredAudiences.length
        : activeTab === 'objectives'
          ? filteredObjectives.length
          : activeTab === 'human-tools'
            ? filteredHumanTools.length
            : filteredOfficialTexts.length;

  const allObjectivesCollapsed =
    filteredObjectives.length > 0 &&
    filteredObjectives.every((o) => collapsedObjectiveIds.has(o.id));

  const toggleAllObjectives = () => {
    if (allObjectivesCollapsed) {
      setCollapsedObjectiveIds(new Set());
    } else {
      setCollapsedObjectiveIds(new Set(filteredObjectives.map((o) => o.id)));
    }
  };

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'معطيات البطاقات' },
        ]}
        title="معطيات البطاقات"
        subtitle="إدارة الجداول المرجعية وتصنيفات البطاقات التقنية والفئات والأهداف والنصوص الرسمية"
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>{activeTabConfig.addLabel}</span>
          </button>
        }
      />

      <ListPage.Card>
        <div
          role="tablist"
          aria-label="أقسام معطيات البطاقات"
          className="flex items-center gap-1 overflow-x-auto border-b border-slate-100 bg-slate-50/50 px-3.5 pt-2.5"
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setActiveTab(tab.id);
                  resetFilters();
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 -mb-px whitespace-nowrap transition-colors ${
                  selected
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                <TabIcon className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums leading-none ${
                      selected
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <ListPage.Toolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder={activeTabConfig.searchPlaceholder}
          quickFilters={quickFilters}
          activeQuickFilter={quickFilter}
          onQuickFilterChange={(id) => {
            setQuickFilter(id);
            setPage(1);
          }}
          sortOptions={sortOptions}
          sortValue={sortBy}
          onSortChange={(val) => {
            setSortBy(val);
            setTableSort(null);
            setPage(1);
          }}
          actionsSlot={
            <div className="flex items-center gap-2">
              {activeTab === 'objectives' && filteredObjectives.length > 0 && (
                <button
                  type="button"
                  onClick={toggleAllObjectives}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <ChevronsUpDown className="size-3.5 text-slate-500" aria-hidden="true" />
                  <span>{allObjectivesCollapsed ? 'توسيع الكل' : 'طي الكل'}</span>
                </button>
              )}
              <span className="text-xs text-muted-foreground tabular-nums px-1">
                {activeCount} عناصر نشطة
              </span>
            </div>
          }
          filtersSlot={
            <div className="flex items-center gap-2">
              {activeTab === 'official-texts' && officialTextCategories.length > 0 && (
                <select
                  aria-label="تصفية حسب الصنف"
                  value={officialTextCategoryFilter}
                  onChange={(e) => {
                    setOfficialTextCategoryFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-2xs focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 transition-colors"
                >
                  <option value="">كل أصناف النصوص</option>
                  {officialTextCategories.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.nameAr}
                    </option>
                  ))}
                </select>
              )}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                >
                  إعادة تعيين
                </button>
              )}
            </div>
          }
        />

        {activeTab === 'categories' && (
          <>
            <ListPage.Table
              columns={categoryColumns}
              items={paginate(filteredCategories)}
              getRowKey={(c) => c.id}
              loading={loading}
              sortBy={tableSort?.key}
              sortOrder={tableSort?.direction}
              onSort={handleTableSort}
              emptyMessage={hasActiveFilters ? 'لا توجد نتائج مطابقة' : 'لا توجد تصنيفات'}
              emptyDescription={
                hasActiveFilters
                  ? 'جرّب تعديل كلمات البحث أو إعادة تعيين الفلاتر.'
                  : 'لم يتم تسجيل أي تصنيف للبطاقات حتى الآن.'
              }
              emptyAction={hasActiveFilters ? resetFilterButton : emptyCreateButton('إضافة تصنيف')}
            />
            {!loading && filteredCategories.length > PAGE_SIZE && (
              <ListPage.Pagination
                page={page}
                limit={PAGE_SIZE}
                total={filteredCategories.length}
                onPageChange={setPage}
              />
            )}
          </>
        )}

        {activeTab === 'audiences' && (
          <>
            <ListPage.Table
              columns={audienceColumns}
              items={paginate(filteredAudiences)}
              getRowKey={(a) => a.id}
              loading={loading}
              sortBy={tableSort?.key}
              sortOrder={tableSort?.direction}
              onSort={handleTableSort}
              emptyMessage={hasActiveFilters ? 'لا توجد نتائج مطابقة' : 'لا توجد فئات مستهدفة'}
              emptyDescription={
                hasActiveFilters
                  ? 'جرّب تعديل كلمات البحث أو إعادة تعيين الفلاتر.'
                  : 'لم يتم تسجيل أي فئة مستهدفة حتى الآن.'
              }
              emptyAction={hasActiveFilters ? resetFilterButton : emptyCreateButton('إضافة فئة')}
            />
            {!loading && filteredAudiences.length > PAGE_SIZE && (
              <ListPage.Pagination
                page={page}
                limit={PAGE_SIZE}
                total={filteredAudiences.length}
                onPageChange={setPage}
              />
            )}
          </>
        )}

        {activeTab === 'objectives' && (
          <div className="p-4 space-y-4">
            {loading ? (
              <div className="p-12 text-center text-muted-foreground text-sm">جاري تحميل البيانات…</div>
            ) : filteredObjectives.length === 0 ? (
              <OdooEmptyState
                title="لا توجد أهداف عامة"
                description="لم يتم تسجيل أي هدف عام حتى الآن."
                actionLabel="إضافة هدف"
                onAction={openCreateModal}
              />
            ) : (
              <div className="space-y-3">
                {filteredObjectives.map((obj, idx) => {
                  const subs = obj.subObjectives || [];
                  const isCollapsed = collapsedObjectiveIds.has(obj.id);
                  return (
                    <div
                      key={obj.id}
                      className={`rounded-xl border bg-card p-4 transition-colors ${
                        subs.length === 0 ? 'border-amber-200/80' : 'border-border/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => {
                              setCollapsedObjectiveIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(obj.id)) next.delete(obj.id);
                                else next.add(obj.id);
                                return next;
                              });
                            }}
                            aria-label={isCollapsed ? 'توسيع الهدف' : 'طي الهدف'}
                            className="mt-0.5 size-7 rounded-lg border border-border/70 bg-background flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
                          >
                            {isCollapsed ? (
                              <ChevronDown className="size-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronUp className="size-3.5" aria-hidden="true" />
                            )}
                          </button>
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center rounded-md bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
                                هدف عام #{idx + 1}
                              </span>
                              {subs.length > 0 ? (
                                <span className="inline-flex items-center rounded-md border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                  {subs.length} أهداف فرعية
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                                  بدون أهداف فرعية
                                </span>
                              )}
                            </div>
                            <h3 className="font-semibold text-foreground text-sm leading-relaxed">
                              {obj.contentAr}
                            </h3>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setSubObjectiveEditingId(null);
                              setSubObjectiveParentId(obj.id);
                              setSubObjectiveContentAr('');
                              setSubObjectiveModalOpen(true);
                            }}
                            aria-label="إضافة هدف فرعي"
                            className="inline-flex items-center gap-1 rounded-lg border border-primary/25 bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
                          >
                            <Plus className="size-3" aria-hidden="true" />
                            <span>هدف فرعي</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal({ ...obj, id: obj.id })}
                            className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-primary transition-colors"
                            title="تعديل"
                          >
                            <Pencil className="size-3" aria-hidden="true" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setArchiveTarget({ tab: 'objectives', id: obj.id })}
                            className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive transition-colors"
                            title="أرشفة"
                          >
                            <Archive className="size-3" aria-hidden="true" />
                            <span>أرشفة</span>
                          </button>
                        </div>
                      </div>

                      {/* Sub-objectives list */}
                      {!isCollapsed && (
                        <div className="mt-3 ps-9 space-y-1.5">
                          {subs.length === 0 ? (
                            <div className="text-xs text-muted-foreground italic py-1">
                              لا توجد أهداف فرعية مسجلة بعد.
                            </div>
                          ) : (
                            <ul className="space-y-1.5">
                              {subs.map((sub, subIdx) => (
                                <li
                                  key={sub.id}
                                  className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs hover:bg-muted/40 transition-colors group"
                                >
                                  <span className="flex items-center gap-2.5 text-foreground min-w-0">
                                    <span className="size-5 rounded-full border border-border bg-background text-[10px] font-bold text-muted-foreground flex items-center justify-center shrink-0 tabular-nums">
                                      {subIdx + 1}
                                    </span>
                                    <span className="leading-relaxed">{sub.contentAr}</span>
                                  </span>
                                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSubObjectiveEditingId(sub.id);
                                        setSubObjectiveParentId(obj.id);
                                        setSubObjectiveContentAr(sub.contentAr);
                                        setSubObjectiveModalOpen(true);
                                      }}
                                      aria-label="تعديل الهدف الفرعي"
                                      title="تعديل"
                                      className="size-7 rounded-lg border border-border/70 bg-background flex items-center justify-center text-muted-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-primary transition-colors"
                                    >
                                      <Pencil className="size-3.5" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setArchiveTarget({ tab: 'sub-objectives', id: sub.id })}
                                      aria-label="أرشفة الهدف الفرعي"
                                      title="أرشفة"
                                      className="size-7 rounded-lg border border-border/70 bg-background flex items-center justify-center text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive transition-colors"
                                    >
                                      <Archive className="size-3.5" aria-hidden="true" />
                                    </button>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'human-tools' && (
          <>
            <ListPage.Table
              columns={humanToolColumns}
              items={paginate(filteredHumanTools)}
              getRowKey={(h) => h.id}
              loading={loading}
              sortBy={tableSort?.key}
              sortOrder={tableSort?.direction}
              onSort={handleTableSort}
              emptyMessage={hasActiveFilters ? 'لا توجد نتائج مطابقة' : 'لا توجد وسائل بشرية'}
              emptyDescription={
                hasActiveFilters
                  ? 'جرّب تعديل كلمات البحث أو إعادة تعيين الفلاتر.'
                  : 'لم يتم تسجيل أي وسيلة بشرية حتى الآن.'
              }
              emptyAction={hasActiveFilters ? resetFilterButton : emptyCreateButton('إضافة وسيلة بشرية')}
            />
            {!loading && filteredHumanTools.length > PAGE_SIZE && (
              <ListPage.Pagination
                page={page}
                limit={PAGE_SIZE}
                total={filteredHumanTools.length}
                onPageChange={setPage}
              />
            )}
          </>
        )}

        {activeTab === 'official-texts' && (
          <>
            <ListPage.Table
              columns={officialTextColumns}
              items={paginate(filteredOfficialTexts)}
              getRowKey={(ot) => ot.id}
              loading={loading}
              sortBy={tableSort?.key}
              sortOrder={tableSort?.direction}
              onSort={handleTableSort}
              emptyMessage={hasActiveFilters ? 'لا توجد نتائج مطابقة' : 'لا توجد نصوص رسمية'}
              emptyDescription={
                hasActiveFilters
                  ? 'جرّب تعديل كلمات البحث أو إعادة تعيين الفلاتر.'
                  : 'لم يتم تسجيل أي نص رسمي حتى الآن.'
              }
              emptyAction={hasActiveFilters ? resetFilterButton : emptyCreateButton('إضافة نص رسمي')}
            />
            {!loading && filteredOfficialTexts.length > PAGE_SIZE && (
              <ListPage.Pagination
                page={page}
                limit={PAGE_SIZE}
                total={filteredOfficialTexts.length}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </ListPage.Card>

      {/* Create / Edit Modal Dialog */}
      <Dialog open={modalOpen} onOpenChange={(open) => !saving && setModalOpen(open)}>
        <DialogContent
          className={`${modalTab === 'official-texts' ? 'max-w-2xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto p-0 gap-0`}
        >
          {(() => {
            const modalMeta: Record<
              Exclude<LookupTab, 'sub-objectives'>,
              { addTitle: string; editTitle: string; desc: string; icon: typeof Tag }
            > = {
              categories: {
                addTitle: 'إضافة تصنيف جديد',
                editTitle: 'تعديل التصنيف',
                desc: 'أدخل اسم التصنيف بالعربية والرمز التعريفي المختصر.',
                icon: Tag,
              },
              audiences: {
                addTitle: 'إضافة فئة مستهدفة',
                editTitle: 'تعديل الفئة المستهدفة',
                desc: 'حدد اسم الفئة المستهدفة التي ترتبط بها البطاقات.',
                icon: Users,
              },
              objectives: {
                addTitle: 'إضافة هدف عام',
                editTitle: 'تعديل الهدف العام',
                desc: 'صغ نص الهدف العام التربوي أو الإرشادي بشكل واضح.',
                icon: Target,
              },
              'human-tools': {
                addTitle: 'إضافة وسيلة بشرية',
                editTitle: 'تعديل بيانات الوسيلة البشرية',
                desc: 'أدخل اللقب والاسم والصفة أو الجهة المعنية.',
                icon: UserCog,
              },
              'official-texts': {
                addTitle: 'إضافة نص رسمي',
                editTitle: 'تعديل النص الرسمي',
                desc: 'أدخل رقم النص الرسمي وعنوانه وتاريخ صدوره وصنفه.',
                icon: FileText,
              },
            };
            const meta = modalMeta[modalTab === 'sub-objectives' ? 'categories' : modalTab];
            const ModalIcon = meta.icon;
            return (
              <>
                <DialogHeader className="px-6 py-4 pe-12 border-b border-border/70 bg-muted/30">
                  <div className="flex items-center gap-3">
                    <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <ModalIcon className="size-4" aria-hidden="true" />
                    </div>
                    <div>
                      <DialogTitle className="text-base">
                        {editingId ? meta.editTitle : meta.addTitle}
                      </DialogTitle>
                      <DialogDescription className="text-xs mt-0.5">
                        {meta.desc}
                      </DialogDescription>
                    </div>
                  </div>
                </DialogHeader>

                <form onSubmit={handleSave} className="p-6 space-y-4">
                  {modalTab === 'categories' && (
                    <>
                      <div className="space-y-1.5">
                        <label htmlFor="cat-name-ar" className="text-xs font-semibold text-foreground block">
                          اسم التصنيف بالعربية *
                        </label>
                        <OdooInput
                          id="cat-name-ar"
                          placeholder="مثال: الإعلام، التوجيه، التقييم..."
                          value={nameAr}
                          onChange={(e) => setNameAr(e.target.value)}
                          required
                          autoFocus
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label htmlFor="cat-code" className="text-xs font-semibold text-foreground block">
                            الرمز *
                          </label>
                          <OdooInput
                            id="cat-code"
                            dir="ltr"
                            className="font-mono uppercase"
                            placeholder="TCI"
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            required
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="cat-name-en" className="text-xs font-semibold text-foreground block">
                            الاسم باللاتينية *
                          </label>
                          <OdooInput
                            id="cat-name-en"
                            dir="ltr"
                            placeholder="TC Information"
                            value={nameEn}
                            onChange={(e) => setNameEn(e.target.value)}
                            required
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {modalTab === 'audiences' && (
                    <div className="space-y-1.5">
                      <label htmlFor="audience-name-ar" className="text-xs font-semibold text-foreground block">
                        اسم الفئة المستهدفة *
                      </label>
                      <OdooInput
                        id="audience-name-ar"
                        placeholder="مثال: التلاميذ، الأولياء، الأساتذة..."
                        value={nameAr}
                        onChange={(e) => setNameAr(e.target.value)}
                        required
                        autoFocus
                      />
                    </div>
                  )}

                  {modalTab === 'objectives' && (
                    <div className="space-y-1.5">
                      <label htmlFor="objective-content-ar" className="text-xs font-semibold text-foreground block">
                        نص الهدف العام *
                      </label>
                      <textarea
                        id="objective-content-ar"
                        rows={3}
                        placeholder="اكتب نص الهدف العام هنا..."
                        value={contentAr}
                        onChange={(e) => setContentAr(e.target.value)}
                        required
                        autoFocus
                        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                      />
                    </div>
                  )}

                  {modalTab === 'human-tools' && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label htmlFor="ht-last-name" className="text-xs font-semibold text-foreground block">
                            اللقب *
                          </label>
                          <OdooInput
                            id="ht-last-name"
                            placeholder="مثال: مدير المؤسسة"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            required
                            autoFocus
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="ht-first-name" className="text-xs font-semibold text-foreground block">
                            الاسم / الصفة *
                          </label>
                          <OdooInput
                            id="ht-first-name"
                            placeholder="مثال: الإداري"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            required
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="ht-address" className="text-xs font-semibold text-foreground block">
                          العنوان / الوظيفة
                        </label>
                        <OdooInput
                          id="ht-address"
                          placeholder="مثال: الإدارة التربوية، الفريق التربوي..."
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  {modalTab === 'official-texts' && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label htmlFor="ot-number" className="text-xs font-semibold text-foreground block">
                            رقم النص *
                          </label>
                          <OdooInput
                            id="ot-number"
                            dir="ltr"
                            className="font-mono"
                            placeholder="12/2024"
                            value={number}
                            onChange={(e) => setNumber(e.target.value)}
                            required
                            autoFocus
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="ot-date" className="text-xs font-semibold text-foreground block">
                            تاريخ الصدور *
                          </label>
                          <OdooInput
                            id="ot-date"
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            required
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="ot-title-ar" className="text-xs font-semibold text-foreground block">
                          عنوان النص *
                        </label>
                        <OdooInput
                          id="ot-title-ar"
                          placeholder="مثال: منشور التوجيه المدرسي..."
                          value={titleAr}
                          onChange={(e) => setTitleAr(e.target.value)}
                          required
                        />
                      </div>
                      {officialTextCategories.length > 0 && (
                        <div className="space-y-1.5">
                          <label htmlFor="ot-category" className="text-xs font-semibold text-foreground block">
                            الصنف *
                          </label>
                          <select
                            id="ot-category"
                            value={String(categoryId)}
                            onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                              setCategoryId(Number(e.target.value))
                            }
                            required
                            className="w-full h-9 rounded-lg border border-input bg-background px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {officialTextCategories.map((c) => (
                              <option key={c.id} value={String(c.id)}>
                                {c.nameAr}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <div className="space-y-1.5">
                        <label htmlFor="ot-file-url" className="text-xs font-semibold text-foreground block">
                          رابط الملف
                        </label>
                        <OdooInput
                          id="ot-file-url"
                          type="url"
                          dir="ltr"
                          placeholder="https://example.com/official-text.pdf"
                          value={fileUrl}
                          onChange={(e) => setFileUrl(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold text-foreground block">
                          الوصف
                        </span>
                        <OdooHtml
                          value={descriptionHtml}
                          onChange={setDescriptionHtml}
                          placeholder="أدخل وصفاً تفصيلياً للنص الرسمي..."
                        />
                      </div>
                    </>
                  )}

                  <DialogFooter className="mt-6 pt-4 border-t border-border/70">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-background px-4 text-xs font-semibold text-foreground hover:bg-muted transition-colors disabled:opacity-50"
                      disabled={saving}
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs disabled:opacity-50"
                      disabled={saving}
                    >
                      {saving ? 'جارٍ الحفظ...' : 'حفظ'}
                    </button>
                  </DialogFooter>
                </form>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Sub-Objective Create / Edit Modal Dialog */}
      <Dialog
        open={subObjectiveModalOpen}
        onOpenChange={(open) => !saving && setSubObjectiveModalOpen(open)}
      >
        <DialogContent className="max-w-lg p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 py-4 pe-12 border-b border-border/70 bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Target className="size-4" aria-hidden="true" />
              </div>
              <div>
                <DialogTitle className="text-base">
                  {subObjectiveEditingId ? 'تعديل الهدف الفرعي' : 'إضافة هدف فرعي'}
                </DialogTitle>
                <DialogDescription className="text-xs mt-0.5">
                  صغ الهدف الفرعي المرتبط بالهدف العام المحدد.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <form onSubmit={handleSaveSubObjective} className="p-6 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="sub-objective-input" className="text-xs font-semibold text-foreground block">
                نص الهدف الفرعي *
              </label>
              <textarea
                id="sub-objective-input"
                rows={3}
                placeholder="اكتب نص الهدف الفرعي هنا..."
                value={subObjectiveContentAr}
                onChange={(e) => setSubObjectiveContentAr(e.target.value)}
                required
                autoFocus
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
              />
            </div>
            <DialogFooter className="mt-6 pt-4 border-t border-border/70">
              <button
                type="button"
                onClick={() => setSubObjectiveModalOpen(false)}
                disabled={saving}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-background px-4 text-xs font-semibold text-foreground hover:bg-muted transition-colors disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-xs"
              >
                {saving ? 'جاري الحفظ…' : 'حفظ'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Archive Confirm Dialog */}
      <OdooConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
        title="تأكيد الأرشفة"
        description="هل أنت متأكد من رغبتك في أرشفة هذا العنصر؟ لن يظهر في القوائم النشطة بعد ذلك."
        confirmLabel="تأكيد الأرشفة"
        cancelLabel="إلغاء"
        variant="danger"
        onConfirm={handleArchive}
      />
    </ListPage>
  );
}
