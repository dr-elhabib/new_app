'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { type ClassCompleteness, type GradeTerm, Term, formatClassCodeAr } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooStatusbar, type OdooStatusbarStage, OdooProgressBar } from '@/components/odoo/inputs';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { apiFetch } from '@/lib/api';

interface CompletenessResponse {
  locked: boolean;
  classes: Array<ClassCompleteness & { classCode: string }>;
}

type ClassCompletenessItem = ClassCompleteness & { classCode: string; id: string };

const LOCK_STAGES: OdooStatusbarStage[] = [
  { value: 'OPEN', label: 'مفتوح للتعديل' },
  { value: 'LOCKED', label: 'معتمد ومقفل' },
];

export default function GradesCompletenessPage() {
  const [selectedTerm, setSelectedTerm] = useState<GradeTerm>(Term.T1);
  const [data, setData] = useState<CompletenessResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showUnlockConfirm, setShowUnlockConfirm] = useState(false);
  const [showLockConfirm, setShowLockConfirm] = useState(false);
  const [currentView, setCurrentView] = useState<OdooViewType>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'COMPLETE' | 'INCOMPLETE'>('ALL');
  const [groupByStatus, setGroupByStatus] = useState(false);

  const loadData = useCallback(() => {
    setLoading(true);
    setMsg(null);
    apiFetch<CompletenessResponse>(`/grades/completeness?term=${selectedTerm}`)
      .then((res) => setData(res))
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل لوحة اكتمال النقاط.',
        });
      })
      .finally(() => setLoading(false));
  }, [selectedTerm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLock = async () => {
    setActionLoading(true);
    setMsg(null);
    try {
      await apiFetch('/grades/lock', {
        method: 'POST',
        body: JSON.stringify({ term: selectedTerm }),
      });
      setMsg({ type: 'ok', text: `تم اعتماد علامات ${selectedTerm} بنجاح وقفل التعديل.` });
      setShowLockConfirm(false);
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل اعتماد الفصل.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnlock = async () => {
    setShowUnlockConfirm(false);
    setActionLoading(true);
    setMsg(null);
    try {
      await apiFetch('/grades/unlock', {
        method: 'POST',
        body: JSON.stringify({ term: selectedTerm }),
      });
      setMsg({
        type: 'ok',
        text: 'تم إلغاء اعتماد الفصل.',
      });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إلغاء اعتماد الفصل.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const columns: OdooListColumn<ClassCompletenessItem>[] = [
    {
      key: 'classCode',
      label: 'القسم',
      sortable: true,
      render: (_val, item) => (
        <span className="font-bold text-foreground">{formatClassCodeAr(item.classCode)}</span>
      ),
    },
    {
      key: 'percent',
      label: 'نسبة الاكتمال',
      sortable: true,
      render: (_val, item) => (
        <div className="w-48 space-y-1">
          <div className="flex justify-between text-xs font-semibold tabular-nums">
            <span>{item.percent}%</span>
            <span className="text-muted-foreground font-normal">
              {item.subjectsComplete} / {item.subjectsTotal} مادة
            </span>
          </div>
          <OdooProgressBar value={item.percent} max={100} variant="semantic" size="sm" />
        </div>
      ),
    },
    {
      key: 'missingSubjects',
      label: 'المواد غير المكتملة',
      render: (_val, item) =>
        item.missingSubjects.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {item.missingSubjects.map((sub) => (
              <span
                key={sub}
                className="px-2 py-0.5 rounded bg-muted text-muted-foreground text-xs font-medium"
              >
                {sub}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-xs font-medium text-emerald-600">✓ مكتمل لجميع المواد</span>
        ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, item) => (
        <Link
          href={`/grades/grid?classId=${item.classId}&term=${selectedTerm}`}
          className="text-xs font-medium text-primary hover:underline"
        >
          كشف النقاط ←
        </Link>
      ),
    },
  ];

  const filterOptions = [
    { id: 'COMPLETE', label: 'مكتملة (100%)', active: statusFilter === 'COMPLETE' },
    { id: 'INCOMPLETE', label: 'غير مكتملة (ناقصة)', active: statusFilter === 'INCOMPLETE' },
  ];

  const groupByOptions = [
    { id: 'STATUS', label: 'حالة الاكتمال', active: groupByStatus },
  ];

  const activeFilters = [
    ...(statusFilter !== 'ALL'
      ? [{ id: statusFilter, label: statusFilter === 'COMPLETE' ? 'مكتملة (100%)' : 'غير مكتملة (ناقصة)' }]
      : []),
    ...(groupByStatus ? [{ id: 'GROUP_STATUS', label: 'مجمعة حسب: حالة الاكتمال' }] : []),
  ];

  const handleFilterToggle = (id: string) => {
    setStatusFilter(statusFilter === id ? 'ALL' : (id as 'COMPLETE' | 'INCOMPLETE'));
  };

  const handleGroupByToggle = (id: string) => {
    if (id === 'STATUS') setGroupByStatus((prev) => !prev);
  };

  const handleFilterRemove = (id: string) => {
    if (id === 'COMPLETE' || id === 'INCOMPLETE') setStatusFilter('ALL');
    if (id === 'GROUP_STATUS') setGroupByStatus(false);
  };

  const filteredClasses = useMemo(() => {
    if (!data) return [];
    let list = data.classes.filter((cls) => {
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const codeMatch = cls.classCode.toLowerCase().includes(q);
        const codeArMatch = formatClassCodeAr(cls.classCode).includes(q);
        const subMatch = cls.missingSubjects.some((s) => s.toLowerCase().includes(q));
        if (!codeMatch && !codeArMatch && !subMatch) return false;
      }
      if (statusFilter === 'COMPLETE' && cls.percent < 100) return false;
      if (statusFilter === 'INCOMPLETE' && cls.percent === 100) return false;
      return true;
    });

    if (groupByStatus) {
      list = [...list].sort((a, b) => {
        const aComplete = a.percent === 100 ? 1 : 0;
        const bComplete = b.percent === 100 ? 1 : 0;
        return aComplete - bComplete;
      });
    }

    return list;
  }, [data, searchQuery, statusFilter, groupByStatus]);

  return (
    <div className="space-y-6">
      {/* 1. ControlPanel Header */}
      <ControlPanel
        breadcrumbs={[{ label: 'لوحة اكتمال النقاط واعتماد الفصل' }]}
        currentView={currentView}
        onViewChange={setCurrentView}
        availableViews={['kanban', 'list']}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="بحث برمز القسم أو المادة..."
        filterOptions={filterOptions}
        onFilterToggle={handleFilterToggle}
        groupByOptions={groupByOptions}
        onGroupByToggle={handleGroupByToggle}
        activeFilters={activeFilters}
        onFilterRemove={handleFilterRemove}
        secondaryActions={
          <div className="flex items-center gap-2">
            <Link
              href="/grades/import"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
            >
              استيراد ملف النقاط
            </Link>
            <Link
              href="/grades/grid"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
            >
              كشف النقاط الشبكي
            </Link>
          </div>
        }
      />

      <h1 className="sr-only">لوحة اكتمال النقاط واعتماد الفصل</h1>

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

      {/* Term Selector & Lock Banner with OdooStatusbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-card border border-border rounded-xl p-4 shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground">الفصل الدراسي:</span>
          <div className="flex bg-muted/60 p-1 rounded-lg border border-border">
            {[
              { id: Term.T1, label: 'الفصل الأول' },
              { id: Term.T2, label: 'الفصل الثاني' },
              { id: Term.T3, label: 'الفصل الثالث' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTerm(t.id as GradeTerm)}
                className={`px-3 py-1.5 text-xs rounded-md font-semibold transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                  selectedTerm === t.id
                    ? 'bg-background shadow-xs text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {data && (
          <div className="flex flex-wrap items-center gap-4">
            <OdooStatusbar
              stages={LOCK_STAGES}
              currentValue={data.locked ? 'LOCKED' : 'OPEN'}
              className="border-0 shadow-none"
            />

            {data.locked ? (
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setShowUnlockConfirm(true)}
                className="inline-flex h-9 items-center justify-center px-4 text-xs font-semibold rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                إلغاء الاعتماد
              </button>
            ) : (
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setShowLockConfirm(true)}
                className="inline-flex h-9 items-center justify-center px-4 text-xs font-semibold rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                اعتماد الفصل
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Content: Kanban Cards or OdooListView */}
      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">
          جاري تحميل بيانات اكتمال النقاط…
        </div>
      ) : !data || data.classes.length === 0 ? (
        <div className="p-12 text-center text-muted-foreground text-sm border border-dashed border-border rounded-xl bg-card">
          لا توجد أقسام مسجلة لهذا الموسم الدراسي.
        </div>
      ) : filteredClasses.length === 0 ? (
        <div className="p-12 text-center text-muted-foreground text-sm border border-dashed border-border rounded-xl bg-card">
          لا توجد أقسام مطابقة للبحث أو التصفية الحالية.
        </div>
      ) : currentView === 'list' ? (
        <OdooListView<ClassCompletenessItem>
          columns={columns}
          data={filteredClasses.map((cls) => ({ ...cls, id: String(cls.classId) }))}
          emptyMessage="لا توجد أقسام مطابقة للبحث أو التصفية الحالية."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredClasses.map((cls) => (
            <div
              key={cls.classId}
              className="border border-border rounded-xl p-5 bg-card space-y-4 shadow-2xs hover:border-primary/50 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-foreground">{formatClassCodeAr(cls.classCode)}</span>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-semibold tabular-nums border ${
                    cls.percent === 100
                      ? 'bg-emerald-500/10 text-emerald-800 border-emerald-500/20'
                      : cls.percent >= 50
                        ? 'bg-amber-500/10 text-amber-800 border-amber-500/20'
                        : 'bg-destructive/10 text-destructive border-destructive/20'
                  }`}
                >
                  {cls.percent}%
                </span>
              </div>

              {/* OdooProgressBar */}
              <div className="space-y-1.5">
                <OdooProgressBar value={cls.percent} max={100} variant="semantic" size="md" />
                <div className="flex justify-between text-xs text-muted-foreground pt-1">
                  <span>
                    المواد المكتملة: {cls.subjectsComplete} من {cls.subjectsTotal}
                  </span>
                  <span>
                    {cls.missingSubjects.length > 0
                      ? `${cls.missingSubjects.length} ناقصة`
                      : 'مكتمل'}
                  </span>
                </div>
              </div>

              {/* Missing subjects */}
              {cls.missingSubjects.length > 0 ? (
                <div className="pt-2 border-t border-border text-xs space-y-1">
                  <span className="text-muted-foreground font-medium">مواد غير مكتملة:</span>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {cls.missingSubjects.map((sub) => (
                      <span
                        key={sub}
                        className="px-2 py-0.5 rounded bg-muted text-muted-foreground font-mono text-[11px]"
                      >
                        {sub}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="pt-2 border-t border-border text-xs text-emerald-600 font-medium">
                  ✓ تم رصد علامات كافة المواد لجميع التلاميذ
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Confirmation Modal for Unlock */}
      <OdooConfirmDialog
        open={showUnlockConfirm}
        onOpenChange={setShowUnlockConfirm}
        variant="danger"
        title="تأكيد إلغاء اعتماد الفصل"
        description="عند إلغاء الاعتماد، سيُتاح تعديل كشف النقاط واستيراد ملفات جديدة لهذا الفصل."
        confirmLabel="تأكيد إلغاء الاعتماد"
        onConfirm={handleUnlock}
      />

      {/* Confirmation Modal for Lock */}
      <OdooConfirmDialog
        open={showLockConfirm}
        onOpenChange={setShowLockConfirm}
        variant="primary"
        title={`اعتماد علامات ${selectedTerm}`}
        description="عند اعتماد الفصل، سيتم قفل إمكانية التعديل على علامات التلاميذ لضمان استقرار الكشوفات والتقارير."
        confirmLabel="تأكيد الاعتماد"
        onConfirm={handleLock}
      />
    </div>
  );
}
