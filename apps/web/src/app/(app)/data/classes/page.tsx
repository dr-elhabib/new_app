'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Coffee, Edit3, FolderClosed, Plus, RotateCcw, Trash2, Users, UserCheck } from 'lucide-react';
import { type ClassRow, formatClassCodeAr, formatLevelAr } from '@oriachad/shared';
import { ListPage, type ListPageColumn, type ListPageGroup } from '@/components/list-page';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { ClassBreakSlotsDialog } from '@/components/classes/ClassBreakSlotsDialog';
import { ClassFormDialog } from '@/components/classes/ClassFormDialog';
import { ClassSpecialtyNotices } from '@/components/classes/ClassSpecialtyNotices';
import { useCurriculumData } from '@/lib/curriculum-data';
import { useSession } from '@/lib/session';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useUrlParam } from '@/lib/use-url-param';
import { classesService } from '@/services/classes.service';

const PAGE_SIZE = 25;

const QUICK_FILTERS = [
  { id: 'ALL', label: 'الكل' },
  { id: 'has_students', label: 'أقسام بها تلاميذ' },
  { id: 'has_repeaters', label: 'تضم معيدين' },
] as const;

const SORT_OPTIONS = [
  { value: 'code:asc', label: 'رمز القسم (أ-ي)' },
  { value: 'headcount:desc', label: 'الأكثر عدداً' },
  { value: 'repeaters:desc', label: 'المعيدون (الأكثر)' },
] as const;

function ClassesContent() {
  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [q, setQ] = useUrlParam('q');
  const [selectedLevel, setSelectedLevel] = useState<string>('');
  const [quickFilter, setQuickFilter] = useState<'ALL' | 'has_students' | 'has_repeaters'>('ALL');
  const [sortBy, setSortBy] = useState<string>('code');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [groupByLevel, setGroupByLevel] = useState(false);
  const [currentView, setCurrentView] = useState<OdooViewType>('list');
  const [page, setPage] = useState(1);

  const { session } = useSession();
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const { levels: dbLevels } = useCurriculumData({
    schoolType: session?.user?.schoolType,
  });

  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [classToArchive, setClassToArchive] = useState<ClassRow | null>(null);
  const [targetClassId, setTargetClassId] = useState<number | ''>('');
  const [archiving, setArchiving] = useState(false);
  const [breakSlotsClass, setBreakSlotsClass] = useState<ClassRow | null>(null);
  const [allLevels, setAllLevels] = useState<string[]>([]);

  const hasStudentsOnly = quickFilter === 'has_students';
  const hasRepeatersOnly = quickFilter === 'has_repeaters';

  const loadClasses = useCallback(() => {
    setLoading(true);
    classesService
      .list({
        level: selectedLevel || undefined,
        hasStudents: hasStudentsOnly,
        hasRepeaters: hasRepeatersOnly,
        q,
        sortBy,
        sortOrder,
      })
      .then((data) => {
        setClassesList(data);
        if (allLevels.length === 0 && !selectedLevel && quickFilter === 'ALL' && !q.trim()) {
          setAllLevels(
            Array.from(new Set(data.map((cls) => cls.level).filter(Boolean))) as string[],
          );
        }
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل قائمة الأقسام',
        });
      })
      .finally(() => setLoading(false));
  }, [selectedLevel, hasStudentsOnly, hasRepeatersOnly, quickFilter, q, sortBy, sortOrder, allLevels.length]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  useEffect(() => {
    setPage(1);
  }, [selectedLevel, quickFilter, q, sortBy, sortOrder]);

  const handleArchive = async () => {
    if (!classToArchive) return;
    setArchiving(true);
    setMsg(null);
    try {
      await classesService.archive(classToArchive.id, {
        moveStudentsTo: targetClassId ? Number(targetClassId) : null,
      });
      setArchiveModalOpen(false);
      setClassToArchive(null);
      setTargetClassId('');
      setMsg({ type: 'ok', text: 'تمت أرشفة القسم بنجاح.' });
      loadClasses();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل أرشفة القسم.',
      });
    } finally {
      setArchiving(false);
    }
  };

  const levelItems =
    dbLevels.length > 0
      ? dbLevels.map((l) => ({ code: l.code, label: l.nameAr }))
      : (allLevels.length > 0
          ? allLevels
          : Array.from(new Set(classesList.map((cls) => cls.level).filter(Boolean)))
        ).map((lvl) => ({ code: String(lvl), label: formatLevelAr(String(lvl)) }));

  const paginatedClasses = useMemo(() => {
    if (groupByLevel) return classesList;
    const start = (page - 1) * PAGE_SIZE;
    return classesList.slice(start, start + PAGE_SIZE);
  }, [classesList, page, groupByLevel]);

  const groupedByLevel = useMemo<ListPageGroup<ClassRow>[] | undefined>(() => {
    if (!groupByLevel) return undefined;
    const map = new Map<string, { label: string; items: ClassRow[] }>();
    for (const cls of classesList) {
      const code = cls.level || 'OTHER';
      const label =
        levelItems.find((l) => l.code === code)?.label || formatLevelAr(code) || 'أخرى';
      const existing = map.get(code);
      if (existing) existing.items.push(cls);
      else map.set(code, { label, items: [cls] });
    }
    return Array.from(map.entries()).map(([code, g]) => ({
      key: code,
      badge: code !== 'OTHER' ? code : undefined,
      label: g.label,
      items: g.items,
    }));
  }, [groupByLevel, classesList, levelItems]);

  const totalHeadcount = useMemo(
    () => classesList.reduce((acc, c) => acc + c.headcount, 0),
    [classesList],
  );
  const totalGirls = useMemo(() => classesList.reduce((acc, c) => acc + c.girls, 0), [classesList]);
  const totalRepeaters = useMemo(
    () => classesList.reduce((acc, c) => acc + c.repeaters, 0),
    [classesList],
  );

  const columns: ListPageColumn<ClassRow>[] = [
    {
      key: 'code',
      label: 'رمز القسم',
      sortable: true,
      render: (cls) => (
        <Link
          href={`/data/classes/${cls.id}`}
          className="font-bold text-slate-900 hover:text-blue-600 transition-colors"
        >
          {formatClassCodeAr(cls.code)}
        </Link>
      ),
    },
    {
      key: 'specialty',
      label: 'التخصص',
      render: (cls) =>
        cls.specialtyNameAr ? (
          <span className="text-xs font-medium text-foreground">{cls.specialtyNameAr}</span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: 'headcount',
      label: 'التعداد الإجمالي',
      sortable: true,
      render: (cls) => (
        <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-800">
          {cls.headcount}
        </span>
      ),
    },
    {
      key: 'boys',
      label: 'ذكور',
      sortable: true,
      render: (cls) => (
        <span className="text-xs font-semibold tabular-nums text-blue-700">{cls.boys}</span>
      ),
    },
    {
      key: 'girls',
      label: 'إناث',
      sortable: true,
      render: (cls) => (
        <span className="text-xs font-semibold tabular-nums text-pink-700">{cls.girls}</span>
      ),
    },
    {
      key: 'repeaters',
      label: 'معيدين',
      sortable: true,
      render: (cls) => (
        <span className="text-xs font-semibold tabular-nums text-amber-700">{cls.repeaters}</span>
      ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      render: (cls) => (
        <ListPage.RowActions
          primary={{
            label: 'عرض',
            href: `/data/classes/${cls.id}`,
            icon: <Edit3 className="size-3 text-slate-400" />,
          }}
          menuItems={[
            {
              label: 'قائمة التلاميذ',
              href: `/data/students?classId=${cls.id}`,
              icon: <Users className="size-3.5 text-slate-400" />,
            },
            {
              label: 'فترات الراحة الأسبوعية',
              icon: <Coffee className="size-3.5 text-amber-600" />,
              onClick: () => setBreakSlotsClass(cls),
            },
            {
              label: 'أرشفة',
              variant: 'danger',
              icon: <Trash2 className="size-3.5" />,
              onClick: () => {
                setClassToArchive(cls);
                setTargetClassId('');
                setArchiveModalOpen(true);
              },
            },
          ]}
        />
      ),
    },
  ];

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'تسجيل بيانات' }, { label: 'الأقسام' }]}
        title="الأقسام التربوية"
        subtitle="إدارة وتسيير الأقسام التربوية، تعداد التلاميذ والتفويج"
        actions={
          <>
            <Link
              href="/data/professors"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
            >
              الأساتذة والمواد
            </Link>
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
            >
              <Plus className="size-3.5" />
              إضافة قسم
            </button>
          </>
        }
      />

      <ListPage.Alert message={msg} onDismiss={() => setMsg(null)} />

      {!loading && <ClassSpecialtyNotices classes={classesList} onOfferChanged={loadClasses} />}

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="إجمالي الأقسام"
          value={classesList.length}
          loading={loading}
          tone="slate"
          active={quickFilter === 'ALL'}
          onClick={() => setQuickFilter('ALL')}
          icon={<FolderClosed className="size-4" />}
        />
        <ListPage.KpiCard
          label="إجمالي التلاميذ"
          value={totalHeadcount}
          loading={loading}
          tone="sky"
          icon={<Users className="size-4" />}
        />
        <ListPage.KpiCard
          label="الإناث"
          value={totalGirls}
          loading={loading}
          tone="emerald"
          icon={<UserCheck className="size-4" />}
        />
        <ListPage.KpiCard
          label="المعيدون"
          value={totalRepeaters}
          loading={loading}
          tone="amber"
          active={quickFilter === 'has_repeaters'}
          onClick={() =>
            setQuickFilter(quickFilter === 'has_repeaters' ? 'ALL' : 'has_repeaters')
          }
          icon={<RotateCcw className="size-4" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={q}
          onSearchChange={(val) => setQ(val)}
          searchPlaceholder="بحث بالرمز أو المستوى…"
          quickFilters={QUICK_FILTERS}
          activeQuickFilter={quickFilter}
          onQuickFilterChange={(id) =>
            setQuickFilter(id as 'ALL' | 'has_students' | 'has_repeaters')
          }
          filtersSlot={
            levelItems.length > 0 ? (
              <select
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                aria-label="تصفية حسب المستوى"
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-2xs focus:outline-none focus:ring-2 focus:ring-slate-400/30"
              >
                <option value="">كل المستويات</option>
                {levelItems.map((lvl) => (
                  <option key={lvl.code} value={lvl.code}>
                    {lvl.label}
                  </option>
                ))}
              </select>
            ) : null
          }
          groupByToggle={{
            label: 'تجميع حسب المستوى',
            active: groupByLevel,
            onToggle: () => setGroupByLevel((prev) => !prev),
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

        {currentView === 'kanban' ? (
          <ListPage.Kanban
            items={paginatedClasses}
            groups={groupedByLevel}
            getItemKey={(c) => c.id}
            loading={loading}
            loadingMessage="جاري تحميل الأقسام…"
            emptyMessage="لا توجد أقسام مسجلة لهذا الموسم."
            emptyDescription="يتم إنشاء الأقسام تلقائيًا عند استيراد قائمة التلاميذ أو إضافتها يدويًا."
            renderCard={(cls) => (
              <div className="p-4 border border-slate-200/80 rounded-xl bg-white space-y-2 shadow-2xs hover:border-slate-400 transition-colors">
                <div className="flex items-center justify-between">
                  <Link
                    href={`/data/classes/${cls.id}`}
                    className="font-bold text-slate-900 hover:text-blue-600 transition-colors"
                  >
                    {formatClassCodeAr(cls.code)}
                  </Link>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700">
                    {cls.headcount} تلميذ
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span className="text-blue-700 font-medium">ذكور: {cls.boys}</span>
                  <span className="text-pink-700 font-medium">إناث: {cls.girls}</span>
                  <span className="text-amber-700 font-medium">معيدون: {cls.repeaters}</span>
                </div>
              </div>
            )}
          />
        ) : (
          <ListPage.Table
            columns={columns}
            items={paginatedClasses}
            groups={groupedByLevel}
            getRowKey={(c) => c.id}
            loading={loading}
            loadingMessage="جاري تحميل الأقسام…"
            emptyMessage="لا توجد أقسام مسجلة لهذا الموسم."
            emptyDescription="يتم إنشاء الأقسام تلقائيًا عند استيراد قائمة التلاميذ أو إضافتها يدويًا."
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(key, direction) => {
              setSortBy(key);
              setSortOrder(direction);
            }}
          />
        )}

        {!groupByLevel && (
          <ListPage.Pagination
            page={page}
            limit={PAGE_SIZE}
            total={classesList.length}
            onPageChange={setPage}
          />
        )}
      </ListPage.Card>

      {classToArchive && (
        <OdooConfirmDialog
          open={archiveModalOpen}
          onOpenChange={setArchiveModalOpen}
          variant="danger"
          title={`أرشفة القسم ${formatClassCodeAr(classToArchive.code)}`}
          description={
            classToArchive.headcount > 0
              ? `يضم هذا القسم حاليًا ${classToArchive.headcount} تلميذ نشط. يجب نقلهم إلى قسم بديل قبل تأكيد الأرشفة.`
              : 'هل أنت متأكد من رغبتك في أرشفة هذا القسم؟ لن يظهر في القوائم النشطة بعد الآن.'
          }
          confirmLabel={archiving ? 'جاري الأرشفة…' : 'تأكيد الأرشفة'}
          confirmDisabled={(classToArchive.headcount > 0 && !targetClassId) || archiving}
          onConfirm={handleArchive}
        >
          {classToArchive.headcount > 0 && (
            <div className="space-y-2 pt-2">
              <Label htmlFor="target-class" className="text-xs font-semibold">
                نقل التلاميذ إلى قسم بديل
              </Label>
              <select
                id="target-class"
                value={targetClassId}
                onChange={(e) => setTargetClassId(Number(e.target.value))}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">اختر القسم المستهدف…</option>
                {classesList
                  .filter((c) => c.id !== classToArchive.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {formatClassCodeAr(c.code)}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </OdooConfirmDialog>
      )}

      <ClassFormDialog
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        establishmentType={session?.user?.schoolType}
        onSuccess={loadClasses}
      />

      <ClassBreakSlotsDialog
        open={breakSlotsClass !== null}
        onOpenChange={(open) => {
          if (!open) setBreakSlotsClass(null);
        }}
        classId={breakSlotsClass?.id ?? null}
        classCode={breakSlotsClass?.code}
        onSuccess={() => {
          setMsg({ type: 'ok', text: 'تم حفظ فترات الراحة الأسبوعية للقسم بنجاح.' });
        }}
      />
    </ListPage>
  );
}

export default function ClassesPage() {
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
      <ClassesContent />
    </Suspense>
  );
}
