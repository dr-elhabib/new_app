'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  ExternalLink,
  Layers,
  Pencil,
  Plus,
  UserRound,
} from 'lucide-react';
import type {
  DiagnosisCategoryDto,
  DirectionShedDto,
  RequiredProcedureDto,
  SupportCounselorDto,
  SupportStudentDto,
} from '@oriachad/shared';
import {
  ListPage,
  type ListPageAlertMessage,
  type ListPageColumn,
  type SortOption,
} from '@/components/list-page';
import { toast } from '@/components/ui/use-toast';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import {
  categoryFromSegment,
  diagnosisResourcesService,
} from '@/services/diagnosis-resources.service';
import {
  RESOURCE_TITLES,
  ResourceFormDialog,
  type BaseResource,
  type ResourceType,
} from './components/ResourceFormDialog';

const PAGE_SIZE = 20;

const SORT_OPTIONS: readonly SortOption[] = [
  { value: 'nameAr:asc', label: 'الاسم (أ - ي)' },
  { value: 'nameAr:desc', label: 'الاسم (ي - أ)' },
];

interface ResourceTabConfig {
  id: ResourceType;
  label: string;
  nameColumnLabel: string;
}

const RESOURCE_TABS: readonly ResourceTabConfig[] = [
  { id: 'support-students', label: 'دعامات التلميذ', nameColumnLabel: 'اسم الدعامة' },
  { id: 'support-counselors', label: 'دعامات المستشار', nameColumnLabel: 'اسم الدعامة' },
  { id: 'required-procedures', label: 'الإجراءات المطلوبة', nameColumnLabel: 'نص الإجراء المطلوب' },
  { id: 'direction-sheds', label: 'التوجيهات', nameColumnLabel: 'نص التوجيه والإرشاد' },
  { id: 'diagnosis-categories', label: 'فئات التشخيص', nameColumnLabel: 'اسم الفئة' },
];

function renderPublishScopeBadge(isPublished: boolean | undefined) {
  return isPublished !== false ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold">
      معتمد للجميع
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold">
      خاص بمستشار (قيد النشر)
    </span>
  );
}

export default function AdminDiagnosisResourcesPage() {
  const [activeTab, setActiveTab] = useState<ResourceType>('support-students');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  // Resource lists
  const [supportStudents, setSupportStudents] = useState<SupportStudentDto[]>([]);
  const [supportCounselors, setSupportCounselors] = useState<SupportCounselorDto[]>([]);
  const [requiredProcedures, setRequiredProcedures] = useState<RequiredProcedureDto[]>([]);
  const [directionSheds, setDirectionSheds] = useState<DirectionShedDto[]>([]);
  const [diagnosisCategories, setDiagnosisCategories] = useState<DiagnosisCategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [alertMsg, setAlertMsg] = useState<ListPageAlertMessage | null>(null);

  // Modal state (only open flag + target record)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<BaseResource | null>(null);

  // Archive confirm state
  const [archiveTarget, setArchiveTarget] = useState<{ type: ResourceType; id: number } | null>(
    null,
  );

  // Debounce search input at 250ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadAll = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    Promise.all([
      diagnosisResourcesService.list('student', debouncedSearch),
      diagnosisResourcesService.list('counselor', debouncedSearch),
      diagnosisResourcesService.list('procedure', debouncedSearch),
      diagnosisResourcesService.list('direction', debouncedSearch),
      diagnosisResourcesService.listCategories(debouncedSearch),
    ])
      .then(([ss, sc, rp, ds, dc]) => {
        if (cancelled) return;
        setSupportStudents(ss);
        setSupportCounselors(sc);
        setRequiredProcedures(rp);
        setDirectionSheds(ds);
        setDiagnosisCategories(dc);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const text = err instanceof Error ? err.message : 'فشل تحميل موارد التشخيص.';
        setLoadError(text);
        setAlertMsg({ type: 'err', text });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch]);

  useEffect(() => {
    return loadAll();
  }, [loadAll]);

  const listsByType: Record<ResourceType, BaseResource[]> = useMemo(
    () => ({
      'support-students': supportStudents,
      'support-counselors': supportCounselors,
      'required-procedures': requiredProcedures,
      'direction-sheds': directionSheds,
      'diagnosis-categories': diagnosisCategories,
    }),
    [
      supportStudents,
      supportCounselors,
      requiredProcedures,
      directionSheds,
      diagnosisCategories,
    ],
  );

  const activeItems = listsByType[activeTab];

  const sortedItems = useMemo(() => {
    const copy = [...activeItems];
    copy.sort((a, b) => {
      const cmp = a.nameAr.localeCompare(b.nameAr, 'ar');
      return sortOrder === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [activeItems, sortOrder]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(sortedItems.length / PAGE_SIZE)));

  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return sortedItems.slice(start, start + PAGE_SIZE);
  }, [sortedItems, safePage]);

  const switchTab = (nextTab: ResourceType) => {
    setActiveTab(nextTab);
    setPage(1);
  };

  const openAddModal = () => {
    setEditingResource(null);
    setModalOpen(true);
  };

  const openEditModal = (res: BaseResource) => {
    setEditingResource(res);
    setModalOpen(true);
  };

  const handlePublish = async (type: 'support-students' | 'support-counselors', id: number) => {
    try {
      await diagnosisResourcesService.publish(
        type === 'support-students' ? 'student' : 'counselor',
        id,
      );
      toast({ title: 'تم قبول السند ونشره لجميع المستشارين بنجاح.' });
      loadAll();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل نشر السند.',
        variant: 'destructive',
      });
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      if (archiveTarget.type === 'diagnosis-categories') {
        await diagnosisResourcesService.archiveCategory(archiveTarget.id);
        toast({ title: 'تمت أرشفة الفئة بنجاح.' });
      } else {
        await diagnosisResourcesService.archive(
          categoryFromSegment(archiveTarget.type),
          archiveTarget.id,
        );
        toast({ title: 'تمت أرشفة المورد بنجاح.' });
      }
      setArchiveTarget(null);
      loadAll();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل أرشفة المورد.',
        variant: 'destructive',
      });
    }
  };

  const activeTabConfig =
    RESOURCE_TABS.find((t) => t.id === activeTab) ?? RESOURCE_TABS[0];

  const isSupportTab =
    activeTab === 'support-students' || activeTab === 'support-counselors';
  const isCategoryTab = activeTab === 'diagnosis-categories';

  const columns: ListPageColumn<BaseResource>[] = [
    {
      key: 'nameAr',
      label: activeTabConfig?.nameColumnLabel ?? 'الاسم',
      sortable: true,
      render: (item) => (
        <button
          type="button"
          onClick={() => openEditModal(item)}
          className="font-semibold text-slate-900 text-start hover:text-primary hover:underline transition-colors block"
        >
          {item.nameAr}
        </button>
      ),
    },
    ...(isSupportTab
      ? ([
          {
            key: 'fileName',
            label: 'الملف المرفق',
            render: (item) =>
              item.fileName ? (
                <span className="inline-flex items-center gap-1 font-mono text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                  {item.fileName} {item.fileType ? `(${item.fileType})` : ''}
                </span>
              ) : (
                <span className="text-slate-400 text-xs">—</span>
              ),
          },
          {
            key: 'url',
            label: 'الرابط',
            render: (item) =>
              item.url ? (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:underline text-xs inline-flex items-center gap-1 font-medium"
                >
                  <span>معاينة</span>
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              ) : (
                <span className="text-slate-400 text-xs">—</span>
              ),
          },
        ] satisfies ListPageColumn<BaseResource>[])
      : []),
    ...(isCategoryTab
      ? ([
          {
            key: 'description',
            label: 'الوصف',
            render: (item) =>
              item.description ? (
                <span className="text-xs text-slate-600">{item.description}</span>
              ) : (
                <span className="text-slate-400 text-xs">—</span>
              ),
          },
        ] satisfies ListPageColumn<BaseResource>[])
      : ([
          {
            key: 'isPublished',
            label: 'نطاق الاعتماد',
            render: (item) => renderPublishScopeBadge(item.isPublished),
          },
        ] satisfies ListPageColumn<BaseResource>[])),
    {
      key: 'actions',
      label: 'الإجراءات',
      headerClassName: 'text-center w-36',
      cellClassName: 'text-center whitespace-nowrap',
      render: (item) => (
        <ListPage.RowActions
          primary={{
            label: 'تعديل',
            icon: <Pencil className="size-3 text-slate-400" />,
            onClick: () => openEditModal(item),
          }}
          menuItems={[
            ...(isSupportTab && item.isPublished === false
              ? [
                  {
                    label: 'قبول ونشر للجميع',
                    icon: <CheckCircle2 className="size-3.5 text-emerald-600" />,
                    onClick: () =>
                      handlePublish(
                        activeTab as 'support-students' | 'support-counselors',
                        item.id,
                      ),
                  },
                ]
              : []),
            {
              label: 'أرشفة',
              variant: 'danger' as const,
              icon: <Archive className="size-3.5" />,
              onClick: () => setArchiveTarget({ type: activeTab, id: item.id }),
            },
          ]}
        />
      ),
    },
  ];

  const emptyAction = (
    <button
      type="button"
      onClick={openAddModal}
      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
    >
      <Plus className="size-3.5" aria-hidden="true" />
      <span>إضافة {RESOURCE_TITLES[activeTab]}</span>
    </button>
  );

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'موارد التشخيص والدعم' },
        ]}
        title="موارد التشخيص والدعم"
        subtitle="إدارة الدعامات والموارد الملحقة بالتشخيصات الرسمية (دعامات التلاميذ، المستشارين، الإجراءات، والتوجيهات)."
        actions={
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>إضافة {RESOURCE_TITLES[activeTab]}</span>
          </button>
        }
      />

      <ListPage.Alert message={alertMsg} onDismiss={() => setAlertMsg(null)} />

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="دعامات التلميذ"
          value={supportStudents.length}
          icon={<BookOpen className="size-4" />}
          tone="slate"
          active={activeTab === 'support-students'}
          onClick={() => switchTab('support-students')}
        />
        <ListPage.KpiCard
          label="دعامات المستشار"
          value={supportCounselors.length}
          icon={<UserRound className="size-4" />}
          tone="sky"
          active={activeTab === 'support-counselors'}
          onClick={() => switchTab('support-counselors')}
        />
        <ListPage.KpiCard
          label="الإجراءات المطلوبة"
          value={requiredProcedures.length}
          icon={<ClipboardCheck className="size-4" />}
          tone="amber"
          active={activeTab === 'required-procedures'}
          onClick={() => switchTab('required-procedures')}
        />
        <ListPage.KpiCard
          label="التوجيهات والفئات"
          value={directionSheds.length + diagnosisCategories.length}
          icon={<Compass className="size-4" />}
          tone="emerald"
          active={activeTab === 'direction-sheds' || activeTab === 'diagnosis-categories'}
          onClick={() => switchTab('direction-sheds')}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <div
          role="tablist"
          aria-label="أقسام موارد التشخيص"
          className="flex items-center gap-1 overflow-x-auto border-b border-slate-100 bg-slate-50/50 px-3.5 pt-2.5"
        >
          {RESOURCE_TABS.map((tab) => {
            const selected = activeTab === tab.id;
            const count = listsByType[tab.id].length;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => switchTab(tab.id)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors flex items-center gap-2 whitespace-nowrap ${
                  selected
                    ? 'border-slate-900 text-slate-900 bg-white rounded-t-lg'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <span>{tab.label}</span>
                <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 text-slate-700 tabular-nums">
                  {count}
                </span>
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
          searchPlaceholder="بحث في الموارد والدعامات..."
          sortOptions={SORT_OPTIONS}
          sortValue={`nameAr:${sortOrder}`}
          onSortChange={(val) => {
            const [, dir] = val.split(':');
            if (dir === 'asc' || dir === 'desc') {
              setSortOrder(dir);
            }
          }}
          actionsSlot={
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Layers className="size-3.5 text-slate-400" aria-hidden="true" />
              <span>
                عرض <strong className="text-slate-800 tabular-nums">{sortedItems.length}</strong> عنصر
              </span>
            </span>
          }
        />

        <ListPage.Table<BaseResource>
          columns={columns}
          items={pagedItems}
          getRowKey={(item) => item.id}
          loading={loading}
          loadingMessage="جاري تحميل الموارد…"
          error={loadError}
          sortBy="nameAr"
          sortOrder={sortOrder}
          onSort={(_col, dir) => setSortOrder(dir)}
          emptyMessage={search ? 'لا توجد عناصر تطابق بحثك' : 'لا توجد عناصر مسجلة'}
          emptyDescription={
            search ? 'جرب البحث بكلمات أخرى.' : 'لم تتم إضافة أي موارد من هذا النوع بعد.'
          }
          emptyAction={emptyAction}
        />

        <ListPage.Pagination
          page={safePage}
          limit={PAGE_SIZE}
          total={sortedItems.length}
          onPageChange={setPage}
        />
      </ListPage.Card>

      <ResourceFormDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        resourceType={activeTab}
        editingResource={editingResource}
        onSuccess={loadAll}
      />

      <OdooConfirmDialog
        open={archiveTarget !== null}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
        variant="danger"
        title="أرشفة المورد"
        description="هل أنت متأكد من رغبتك في أرشفة هذا المورد؟"
        confirmLabel="تأكيد الأرشفة"
        onConfirm={handleArchive}
      />
    </ListPage>
  );
}
