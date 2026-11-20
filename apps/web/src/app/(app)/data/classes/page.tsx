'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ClassRow, formatClassCodeAr, formatLevelAr } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooEmptyState } from '@/components/odoo/inputs';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { ClassFormDialog } from '@/components/classes/ClassFormDialog';
import { useCurriculumData } from '@/lib/curriculum-data';
import { useSession } from '@/lib/session';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { apiFetch } from '@/lib/api';
import { useUrlParam } from '@/lib/use-url-param';

type ClassListItem = Omit<ClassRow, 'id'> & { id: string };

function ClassesContent() {
  const router = useRouter();
  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // URL search
  const [q, setQ] = useUrlParam('q');

  // Filters & Grouping
  const [selectedLevel, setSelectedLevel] = useState<string>('');
  const [hasStudentsOnly, setHasStudentsOnly] = useState<boolean>(false);
  const [hasRepeatersOnly, setHasRepeatersOnly] = useState<boolean>(false);
  const [groupByLevel, setGroupByLevel] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<string>('code');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // User session
  const { session } = useSession();

  // Create class modal
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Levels from database based on establishment type
  const { levels: dbLevels } = useCurriculumData({
    schoolType: session?.user?.schoolType,
  });

  // Archive modal
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [classToArchive, setClassToArchive] = useState<ClassRow | null>(null);
  const [targetClassId, setTargetClassId] = useState<number | ''>('');
  const [archiving, setArchiving] = useState(false);
  const [allLevels, setAllLevels] = useState<string[]>([]);

  const loadClasses = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedLevel) params.set('level', selectedLevel);
    if (hasStudentsOnly) params.set('hasStudents', 'true');
    if (hasRepeatersOnly) params.set('hasRepeaters', 'true');
    if (q.trim()) params.set('q', q.trim());
    params.set('sortBy', groupByLevel ? 'level' : sortBy);
    params.set('sortOrder', sortOrder);
    const qs = params.toString() ? `?${params.toString()}` : '';

    apiFetch<ClassRow[]>(`/classes${qs}`)
      .then((data) => {
        setClassesList(data);
        if (allLevels.length === 0 && !selectedLevel && !hasStudentsOnly && !hasRepeatersOnly && !q.trim()) {
          setAllLevels(Array.from(new Set(data.map((cls) => cls.level).filter(Boolean))) as string[]);
        }
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل قائمة الأقسام',
        });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadClasses();
  }, [selectedLevel, hasStudentsOnly, hasRepeatersOnly, q, sortBy, sortOrder, groupByLevel]);

  const handleArchive = async () => {
    if (!classToArchive) return;
    setArchiving(true);
    setMsg(null);
    try {
      await apiFetch(`/classes/${classToArchive.id}/archive`, {
        method: 'POST',
        body: JSON.stringify({
          moveStudentsTo: targetClassId ? Number(targetClassId) : null,
        }),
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

  const levelItems = dbLevels.length > 0
    ? dbLevels.map((l) => ({ code: l.code, label: l.nameAr }))
    : (allLevels.length > 0
        ? allLevels
        : Array.from(new Set(classesList.map((cls) => cls.level).filter(Boolean)))
      ).map((lvl) => ({ code: String(lvl), label: formatLevelAr(String(lvl)) }));

  const filteredClasses = classesList;

  const filterOptions = [
    { id: 'has_students', label: 'أقسام بها تلاميذ', active: hasStudentsOnly },
    { id: 'has_repeaters', label: 'تضم معيدين', active: hasRepeatersOnly },
    ...levelItems.map((lvl) => ({
      id: `lvl-${lvl.code}`,
      label: lvl.label,
      active: selectedLevel === lvl.code,
    })),
  ];

  const activeFilters = [
    ...(hasStudentsOnly ? [{ id: 'has_students', label: 'أقسام بها تلاميذ' }] : []),
    ...(hasRepeatersOnly ? [{ id: 'has_repeaters', label: 'تضم معيدين' }] : []),
    ...(selectedLevel
      ? [
          {
            id: `lvl-${selectedLevel}`,
            label: levelItems.find((l) => l.code === selectedLevel)?.label || formatLevelAr(selectedLevel),
          },
        ]
      : []),
  ];

  const columns: OdooListColumn<ClassListItem>[] = [
    {
      key: 'code',
      label: 'رمز القسم',
      sortable: true,
      render: (_val, cls) => (
        <Link href={`/classes/${cls.id}`} className="font-bold hover:text-primary transition-colors">
          {formatClassCodeAr(cls.code)}
        </Link>
      ),
    },
    {
      key: 'headcount',
      label: 'التعداد الإجمالي',
      sortable: true,
      render: (_val, cls) => (
        <span className="inline-block rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold tabular-nums text-secondary-foreground">
          {cls.headcount}
        </span>
      ),
    },
    {
      key: 'boys',
      label: 'ذكور',
      sortable: true,
      render: (_val, cls) => (
        <span className="text-xs font-semibold tabular-nums text-blue-700">{cls.boys}</span>
      ),
    },
    {
      key: 'girls',
      label: 'إناث',
      sortable: true,
      render: (_val, cls) => (
        <span className="text-xs font-semibold tabular-nums text-pink-700">{cls.girls}</span>
      ),
    },
    {
      key: 'repeaters',
      label: 'معيدين',
      sortable: true,
      render: (_val, cls) => (
        <span className="text-xs font-semibold tabular-nums text-amber-700">{cls.repeaters}</span>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, cls) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/data/classes/${cls.id}`}
            className="text-xs font-medium text-primary hover:underline"
          >
            تفاصيل وفترات الراحة
          </Link>
          <span className="text-border">|</span>
          <Link
            href={`/data/students?classId=${cls.id}`}
            className="text-xs font-medium text-muted-foreground hover:underline"
          >
            قائمة التلاميذ
          </Link>
          <span className="text-border">|</span>
          <button
            type="button"
            onClick={() => {
              const original = classesList.find((c) => c.id === Number(cls.id)) ?? null;
              setClassToArchive(original);
              setTargetClassId('');
              setArchiveModalOpen(true);
            }}
            className="text-xs font-medium text-destructive hover:underline"
          >
            أرشفة
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ControlPanel
        breadcrumbs={[
          { label: 'تسجيل بيانات', href: '/data/classes' },
          { label: 'الأقسام' },
        ]}
        title="الأقسام التربوية"
        subtitle="إدارة وتسيير الأقسام التربوية، تعداد التلاميذ والتفويج"
        searchQuery={q}
        onSearchChange={(val) => setQ(val)}
        searchPlaceholder="بحث بالرمز أو المستوى…"
        availableViews={['list']}
        filterOptions={filterOptions}
        onFilterToggle={(id) => {
          if (id === 'has_students') setHasStudentsOnly((prev) => !prev);
          else if (id === 'has_repeaters') setHasRepeatersOnly((prev) => !prev);
          else if (id.startsWith('lvl-')) {
            const lvl = id.replace('lvl-', '');
            setSelectedLevel((prev) => (prev === lvl ? '' : lvl));
          }
        }}
        groupByOptions={[
          { id: 'level', label: 'المستوى الدراسي', active: groupByLevel },
        ]}
        onGroupByToggle={(id) => {
          if (id === 'level') setGroupByLevel((prev) => !prev);
        }}
        activeFilters={activeFilters}
        onFilterRemove={(id) => {
          if (id === 'has_students') setHasStudentsOnly(false);
          else if (id === 'has_repeaters') setHasRepeatersOnly(false);
          else if (id.startsWith('lvl-')) setSelectedLevel('');
        }}
        primaryAction={{
          label: 'إضافة قسم',
          onClick: () => setCreateModalOpen(true),
        }}
        secondaryActions={
          <Link
            href="/data/professors"
            className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
          >
            الأساتذة والمواد
          </Link>
        }
      />

      {msg && (
        <div
          role="alert"
          className={`p-4 rounded-xl text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800'
              : 'bg-destructive/10 border-destructive/20 text-destructive'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      <div aria-live="polite" aria-busy={loading ? 'true' : 'false'}>
        {loading ? (
          <div className="space-y-2 rounded-xl border border-border bg-card p-6">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : filteredClasses.length === 0 ? (
          <OdooEmptyState
            title="لا توجد أقسام مسجلة لهذا الموسم."
            description="يتم إنشاء الأقسام تلقائيًا عند استيراد قائمة التلاميذ."
            actionLabel="الانتقال إلى صفحة التلاميذ لاستيراد ملف الرقمنة"
            onAction={() => router.push('/students')}
          />
        ) : (
          <OdooListView<ClassListItem>
            columns={columns}
            data={filteredClasses.map((cls) => ({ ...cls, id: String(cls.id) }))}
            onSort={(key, direction) => {
              setSortBy(key);
              setSortOrder(direction);
            }}
            emptyMessage="لا توجد أقسام مسجلة لهذا الموسم."
          />
        )}
      </div>

      {/* Archive Modal */}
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

      {/* Add Class Form Modal */}
      <ClassFormDialog
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        establishmentType={session?.user?.schoolType}
        onSuccess={loadClasses}
      />
    </div>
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
