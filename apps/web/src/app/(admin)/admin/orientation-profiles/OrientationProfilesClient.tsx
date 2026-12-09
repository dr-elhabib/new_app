'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type AdminOrientationOptionView,
  ORIENTATION_OPTION_TYPE_AR,
  type StreamProfileView,
  type SubjectRow,
} from '@oriachad/shared';
import {
  CheckCircle2,
  Compass,
  Layers,
  Pencil,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  ListPage,
  type ListPageAlertMessage,
  type ListPageColumn,
  type QuickFilterOption,
} from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { fetchSubjects } from '@/lib/curriculum-data';
import { formatAverageAr } from '@/lib/dashboard-format';
import { orientationAdminService } from '@/services/orientation-admin.service';
import { OrientationOptionFormDialog } from './OrientationOptionFormDialog';

type ScopeFilter = 'ALL' | '4AM' | '1AS:ST' | '1AS:L' | 'CONFIGURED' | 'UNCONFIGURED' | 'VOCATIONAL';

const GROUP_LABELS: Readonly<Record<string, string>> = {
  '4AM:': 'السنة الرابعة متوسط (4AM)',
  '1AS:ST': 'الأولى ثانوي — علوم وتكنولوجيا',
  '1AS:L': 'الأولى ثانوي — آداب',
};

function groupLabelFor(levelCode: string, sourceStreamCode: string | null): string {
  const key = `${levelCode}:${sourceStreamCode ?? ''}`;
  return GROUP_LABELS[key] ?? (sourceStreamCode ? `${levelCode} — ${sourceStreamCode}` : levelCode);
}

const QUICK_FILTERS: QuickFilterOption[] = [
  { id: 'ALL', label: 'الكل' },
  { id: '4AM', label: 'الرابعة متوسط' },
  { id: '1AS:ST', label: '1 ثا علوم وتكنولوجيا' },
  { id: '1AS:L', label: '1 ثا آداب' },
  { id: 'VOCATIONAL', label: 'التكوين والتعليم المهني' },
];

export function OrientationProfilesClient() {
  const [options, setOptions] = useState<AdminOrientationOptionView[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [alertMsg, setAlertMsg] = useState<ListPageAlertMessage | null>(null);
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminOrientationOptionView | null>(null);
  const [deleting, setDeleting] = useState<AdminOrientationOptionView | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadAll = useCallback(() => {
    setLoading(true);
    setAlertMsg(null);
    Promise.all([orientationAdminService.listOptions(), fetchSubjects()])
      .then(([opts, subjs]) => {
        setOptions(opts);
        setSubjects(subjs);
      })
      .catch((err: unknown) =>
        setAlertMsg({
          type: 'err',
          text: err instanceof Error && err.message ? err.message : 'فشل تحميل خيارات التوجيه.',
        }),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleProfileSaved = useCallback((optionId: number, profile: StreamProfileView) => {
    setOptions((prev) =>
      prev.map((item) => (item.id === optionId ? { ...item, profile } : item)),
    );
    setAlertMsg({ type: 'ok', text: 'تم حفظ الملمح بنجاح.' });
  }, []);

  const openForm = useCallback((option: AdminOrientationOptionView | null) => {
    setEditing(option);
    setFormOpen(true);
  }, []);

  const handleOptionSaved = useCallback((saved: AdminOrientationOptionView) => {
    setOptions((prev) => {
      const exists = prev.some((o) => o.id === saved.id);
      return exists ? prev.map((o) => (o.id === saved.id ? saved : o)) : [...prev, saved];
    });
    setAlertMsg({ type: 'ok', text: 'تم حفظ خيار التوجيه بنجاح.' });
  }, []);

  const confirmDelete = useCallback(async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await orientationAdminService.deleteOption(deleting.id);
      setOptions((prev) => prev.filter((o) => o.id !== deleting.id));
      setAlertMsg({ type: 'ok', text: `تم حذف «${deleting.nameAr}».` });
      setDeleting(null);
    } catch (err: unknown) {
      setAlertMsg({
        type: 'err',
        text: err instanceof Error && err.message ? err.message : 'تعذر حذف الخيار.',
      });
      setDeleting(null);
    } finally {
      setDeleteBusy(false);
    }
  }, [deleting]);

  const stats = useMemo(() => {
    const streams = options.filter((o) => o.type === 'STREAM');
    const configured = streams.filter((o) => o.profile !== null).length;
    const vocational = options.length - streams.length;
    return {
      total: options.length,
      streams: streams.length,
      configured,
      vocational,
    };
  }, [options]);

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return options.filter((o) => {
      if (scopeFilter === '4AM' && o.levelCode !== '4AM') return false;
      if (scopeFilter === '1AS:ST' && !(o.levelCode === '1AS' && o.sourceStreamCode === 'ST')) return false;
      if (scopeFilter === '1AS:L' && !(o.levelCode === '1AS' && o.sourceStreamCode === 'L')) return false;
      if (scopeFilter === 'CONFIGURED' && !(o.type === 'STREAM' && o.profile !== null)) return false;
      if (scopeFilter === 'UNCONFIGURED' && !(o.type === 'STREAM' && o.profile === null)) return false;
      if (scopeFilter === 'VOCATIONAL' && o.type === 'STREAM') return false;
      if (!q) return true;
      return (
        o.nameAr.toLowerCase().includes(q) ||
        o.levelCode.toLowerCase().includes(q) ||
        (o.sourceStreamCode?.toLowerCase().includes(q) ?? false) ||
        (o.targetStreamNameAr?.toLowerCase().includes(q) ?? false) ||
        (o.targetSpecialtyNameAr?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [options, scopeFilter, search]);

  const siblingOptionsForEditing = useMemo(() => {
    if (
      !editing ||
      editing.targetSpecialtyId === null ||
      editing.targetStreamId === null
    ) {
      return [];
    }
    return options.filter(
      (other) =>
        other.type === 'STREAM' &&
        other.id !== editing.id &&
        other.targetSpecialtyId !== null &&
        other.targetStreamId === editing.targetStreamId &&
        other.profile !== null,
    );
  }, [options, editing]);

  const columns: ListPageColumn<AdminOrientationOptionView>[] = [
    {
      key: 'nameAr',
      label: 'خيار التوجيه',
      render: (item) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold text-slate-900">{item.nameAr}</span>
          {(item.targetStreamNameAr || item.targetSpecialtyNameAr) && (
            <span className="text-[11px] text-slate-500">
              {[item.targetStreamNameAr, item.targetSpecialtyNameAr].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'level',
      label: 'المستوى والمسار',
      render: (item) => (
        <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
          {groupLabelFor(item.levelCode, item.sourceStreamCode)}
        </span>
      ),
    },
    {
      key: 'type',
      label: 'النوع',
      render: (item) => (
        <span className="text-xs font-medium text-slate-600">
          {ORIENTATION_OPTION_TYPE_AR[item.type]}
        </span>
      ),
    },
    {
      key: 'defaultThreshold',
      label: 'العتبة العامة',
      render: (item) =>
        item.type === 'STREAM' && item.profile ? (
          <span className="font-bold text-slate-900 tabular-nums">
            {formatAverageAr(item.profile.defaultThreshold)} / 20
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'subjects',
      label: 'المواد المميزة وعتباتها',
      render: (item) => {
        if (item.type !== 'STREAM' || !item.profile || item.profile.subjects.length === 0) {
          return <span className="text-xs text-slate-400">—</span>;
        }
        return (
          <div className="flex flex-wrap gap-1">
            {item.profile.subjects.map((s) => (
              <span
                key={s.subjectCode}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-700 tabular-nums"
              >
                <span className="font-medium">{s.subjectNameAr ?? s.subjectCode}</span>
                <span className="text-slate-400">×{s.coefficient}</span>
                {s.threshold !== null && s.threshold !== undefined && (
                  <span className="rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-800">
                    ≥{formatAverageAr(s.threshold)}
                  </span>
                )}
              </span>
            ))}
          </div>
        );
      },
    },
    {
      key: 'status',
      label: 'الحالة',
      render: (item) => {
        if (item.type !== 'STREAM') {
          return (
            <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              دون ملمح
            </span>
          );
        }
        return item.profile ? (
          <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            مضبوط
          </span>
        ) : (
          <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
            غير مضبوط
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (item) => (
        <ListPage.RowActions
          primary={{
            label: 'تعديل',
            icon: <Pencil className="size-3.5" aria-hidden="true" />,
            onClick: () => openForm(item),
          }}
          menuItems={[
            {
              label: 'حذف',
              icon: <Trash2 className="size-3.5" aria-hidden="true" />,
              variant: 'danger',
              onClick: () => setDeleting(item),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'الإدارة', href: '/admin' }, { label: 'ملمح شعب التوجيه' }]}
        title="ملمح شعب التوجيه"
        subtitle="ضبط عتبات القبول الافتراضية والمواد المميزة وعتباتها ومعاملاتها لكل خيار توجيه"
        actions={
          <Button type="button" onClick={() => openForm(null)} className="gap-1.5 rounded-xl">
            <Plus className="size-4" aria-hidden="true" />
            <span>إضافة خيار</span>
          </Button>
        }
      />

      <ListPage.Alert message={alertMsg} onDismiss={() => setAlertMsg(null)} />

      <ListPage.KpiRow columns={4}>
        <ListPage.KpiCard
          label="إجمالي الخيارات"
          value={stats.total}
          loading={loading}
          active={scopeFilter === 'ALL'}
          onClick={() => setScopeFilter('ALL')}
          icon={<Layers className="size-4" aria-hidden="true" />}
        />
        <ListPage.KpiCard
          label="الشعب الأكاديمية"
          value={stats.streams}
          loading={loading}
          icon={<Compass className="size-4" aria-hidden="true" />}
        />
        <ListPage.KpiCard
          label="الشعب المضبوطة"
          value={stats.configured}
          loading={loading}
          tone="emerald"
          active={scopeFilter === 'CONFIGURED'}
          onClick={() => setScopeFilter((prev) => (prev === 'CONFIGURED' ? 'ALL' : 'CONFIGURED'))}
          icon={<CheckCircle2 className="size-4" aria-hidden="true" />}
        />
        <ListPage.KpiCard
          label="خيارات مهنية"
          value={stats.vocational}
          loading={loading}
          tone="amber"
          active={scopeFilter === 'VOCATIONAL'}
          onClick={() => setScopeFilter((prev) => (prev === 'VOCATIONAL' ? 'ALL' : 'VOCATIONAL'))}
          icon={<Wrench className="size-4" aria-hidden="true" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="بحث باسم الشعبة أو التخصص أو المستوى…"
          quickFilters={QUICK_FILTERS}
          activeQuickFilter={
            QUICK_FILTERS.some((f) => f.id === scopeFilter) ? scopeFilter : 'ALL'
          }
          onQuickFilterChange={(id) => setScopeFilter(id as ScopeFilter)}
        />

        <ListPage.Table<AdminOrientationOptionView>
          columns={columns}
          items={filteredOptions}
          getRowKey={(item) => item.id}
          loading={loading}
          loadingMessage="جاري تحميل خيارات التوجيه…"
          emptyMessage={
            options.length === 0
              ? 'لا توجد خيارات توجيه بعد. أضف خياراً جديداً للبدء.'
              : 'لا توجد خيارات مطابقة للبحث أو التصفية الحالية.'
          }
        />
      </ListPage.Card>

      <OrientationOptionFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        option={editing}
        subjects={subjects}
        siblingOptions={siblingOptionsForEditing}
        onSaved={handleOptionSaved}
        onProfileCopied={handleProfileSaved}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="حذف خيار التوجيه"
        description={
          deleting
            ? `سيُحذف «${deleting.nameAr}» وملمحه. لا يمكن حذف خيار سجّل له تلاميذ رغبات.`
            : undefined
        }
        confirmLabel="حذف"
        destructive
        busy={deleteBusy}
        onConfirm={confirmDelete}
      />
    </ListPage>
  );
}
