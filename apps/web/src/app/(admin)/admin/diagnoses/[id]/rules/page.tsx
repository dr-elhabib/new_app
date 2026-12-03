'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Archive,
  ArrowRight,
  ChevronDown,
  Filter,
  GitBranch,
  GraduationCap,
  Pencil,
  Plus,
  RotateCcw,
  UserRound,
  Users,
} from 'lucide-react';
import {
  type AnalysisRuleView,
  type DiagnosisView,
  RULE_TARGET_AR,
  type RuleSubjectOption,
  type RuleTarget,
} from '@oriachad/shared';
import {
  ListPage,
  type ListPageAlertMessage,
  type ListPageColumn,
} from '@/components/list-page';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { toast } from '@/components/ui/use-toast';
import { adminDiagnosesService } from '@/services/admin-diagnoses.service';
import { analysisRulesService } from '@/services/analysis-rules.service';
import {
  RULE_ANALYSES,
  RULE_SCHOOL_TYPES,
  RuleFormDialog,
} from './components/RuleFormDialog';

const PAGE_SIZE = 20;

/** "متى يُقترح هذا التشخيص": the analysis rules that lead to one diagnosis (2.26). */
export default function DiagnosisRulesPage() {
  const { id } = useParams<{ id: string }>();
  const diagnosisId = Number(id);

  const [diagnosis, setDiagnosis] = useState<DiagnosisView | null>(null);
  const [rules, setRules] = useState<AnalysisRuleView[]>([]);
  const [subjects, setSubjects] = useState<RuleSubjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [alertMsg, setAlertMsg] = useState<ListPageAlertMessage | null>(null);

  // Filters & pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [targetFilter, setTargetFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);

  // Modal & archive state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AnalysisRuleView | null>(null);
  const [archiveRuleId, setArchiveRuleId] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadRules = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    analysisRulesService
      .list({ diagnosisId, target: targetFilter, q: debouncedSearch })
      .then((list) => {
        if (!cancelled) setRules(list);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        const text = e instanceof Error ? e.message : 'فشل التحميل.';
        setLoadError(text);
        setAlertMsg({ type: 'err', text });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [diagnosisId, targetFilter, debouncedSearch]);

  useEffect(() => {
    return loadRules();
  }, [loadRules]);

  useEffect(() => {
    adminDiagnosesService
      .get(diagnosisId)
      .then(setDiagnosis)
      .catch(() => undefined);

    analysisRulesService
      .subjects()
      .then(setSubjects)
      .catch(() => undefined);
  }, [diagnosisId]);

  const handleArchive = async () => {
    if (archiveRuleId === null) return;
    try {
      await analysisRulesService.archive(archiveRuleId);
      setArchiveRuleId(null);
      toast({ title: 'تمت أرشفة الشرط بنجاح.' });
      loadRules();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشلت الأرشفة.',
        variant: 'destructive',
      });
    }
  };

  const openCreate = () => {
    setEditingRule(null);
    setDialogOpen(true);
  };

  const openEdit = (rule: AnalysisRuleView) => {
    setEditingRule(rule);
    setDialogOpen(true);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setTargetFilter('ALL');
    setPage(1);
  };

  const hasActiveFilters = Boolean(targetFilter !== 'ALL' || searchQuery.trim());

  const safePage = Math.min(page, Math.max(1, Math.ceil(rules.length / PAGE_SIZE)));
  const pagedRules = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return rules.slice(start, start + PAGE_SIZE);
  }, [rules, safePage]);

  const counts = useMemo(
    () => ({
      total: rules.length,
      student: rules.filter((r) => r.target === 'STUDENT').length,
      classCount: rules.filter((r) => r.target === 'CLASS').length,
      level: rules.filter((r) => r.target === 'LEVEL').length,
    }),
    [rules],
  );

  const columns: ListPageColumn<AnalysisRuleView>[] = [
    {
      key: 'textAr',
      label: 'الشرط التحليلي',
      render: (r) => (
        <span className="font-mono text-xs sm:text-sm text-slate-900 font-semibold block" dir="rtl">
          {r.textAr}
        </span>
      ),
    },
    {
      key: 'analysis',
      label: 'التحليل',
      render: (r) => (
        <span className="text-xs font-medium text-slate-700">
          {RULE_ANALYSES.find((a) => a.value === r.analysis)?.label ?? r.analysis}
        </span>
      ),
    },
    {
      key: 'target',
      label: 'يُطبّق على',
      headerClassName: 'text-center',
      cellClassName: 'text-center whitespace-nowrap',
      render: (r) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
          {RULE_TARGET_AR[r.target]}
        </span>
      ),
    },
    {
      key: 'schoolType',
      label: 'الطور الدراسي',
      headerClassName: 'text-center',
      cellClassName: 'text-center whitespace-nowrap',
      render: (r) => (
        <span className="text-xs text-slate-600">
          {RULE_SCHOOL_TYPES.find((s) => s.value === r.schoolType)?.label ?? r.schoolType}
        </span>
      ),
    },
    {
      key: 'proposeGroup',
      label: 'اقتراح فوج',
      headerClassName: 'text-center',
      cellClassName: 'text-center whitespace-nowrap',
      render: (r) =>
        r.proposeGroup ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-xs font-semibold">
            يقترح فوجاً
          </span>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      headerClassName: 'text-center w-36',
      cellClassName: 'text-center whitespace-nowrap',
      render: (r) => (
        <ListPage.RowActions
          primary={{
            label: 'تعديل',
            icon: <Pencil className="size-3 text-slate-400" />,
            onClick: () => openEdit(r),
          }}
          menuItems={[
            {
              label: 'أرشفة',
              variant: 'danger',
              icon: <Archive className="size-3.5" />,
              onClick: () => setArchiveRuleId(r.id),
            },
          ]}
        />
      ),
    },
  ];

  const targetSelect = (
    <div className="relative">
      <Filter
        aria-hidden="true"
        className="absolute start-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400 pointer-events-none"
      />
      <select
        value={targetFilter}
        onChange={(e) => {
          setPage(1);
          setTargetFilter(e.target.value);
        }}
        aria-label="تصفية حسب الفئة المستهدفة"
        className="appearance-none h-9 rounded-xl border border-slate-200 bg-white ps-8 pe-8 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-2xs focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 transition-colors"
      >
        <option value="ALL">جميع المستهدفين</option>
        {(Object.entries(RULE_TARGET_AR) as Array<[RuleTarget, string]>).map(
          ([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ),
        )}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="absolute end-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400 pointer-events-none"
      />
    </div>
  );

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'دليل التشخيصات', href: '/admin/diagnoses' },
          { label: diagnosis ? diagnosis.titleAr : 'التشخيص' },
          { label: 'شروط الاقتراح' },
        ]}
        title={
          diagnosis
            ? `شروط اقتراح: ${diagnosis.titleAr}`
            : 'شروط اقتراح التشخيص'
        }
        subtitle="تعريف القواعد الحسابية والتحليلية التي تقترح هذا التشخيص للتلاميذ والأفواج آلياً."
        actions={
          <>
            <Link
              href="/admin/diagnoses"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <ArrowRight className="size-3.5" aria-hidden="true" />
              <span>العودة للتشخيصات</span>
            </Link>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>شرط جديد</span>
            </button>
          </>
        }
      />

      <ListPage.Alert message={alertMsg} onDismiss={() => setAlertMsg(null)} />

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="إجمالي الشروط"
          value={counts.total}
          icon={<GitBranch className="size-4" />}
          tone="slate"
          active={targetFilter === 'ALL'}
          onClick={() => {
            setPage(1);
            setTargetFilter('ALL');
          }}
        />
        <ListPage.KpiCard
          label="شروط التلميذ الفردي"
          value={counts.student}
          icon={<UserRound className="size-4" />}
          tone="sky"
          active={targetFilter === 'STUDENT'}
          onClick={() => {
            setPage(1);
            setTargetFilter((p) => (p === 'STUDENT' ? 'ALL' : 'STUDENT'));
          }}
        />
        <ListPage.KpiCard
          label="شروط القسم"
          value={counts.classCount}
          icon={<Users className="size-4" />}
          tone="emerald"
          active={targetFilter === 'CLASS'}
          onClick={() => {
            setPage(1);
            setTargetFilter((p) => (p === 'CLASS' ? 'ALL' : 'CLASS'));
          }}
        />
        <ListPage.KpiCard
          label="شروط المستوى"
          value={counts.level}
          icon={<GraduationCap className="size-4" />}
          tone="amber"
          active={targetFilter === 'LEVEL'}
          onClick={() => {
            setPage(1);
            setTargetFilter((p) => (p === 'LEVEL' ? 'ALL' : 'LEVEL'));
          }}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="بحث في شروط الاقتراح..."
          filtersSlot={targetSelect}
        />

        <ListPage.Table
          columns={columns}
          items={pagedRules}
          getRowKey={(r) => r.id}
          loading={loading}
          error={loadError}
          loadingMessage="جاري تحميل شروط الاقتراح…"
          emptyMessage={
            hasActiveFilters
              ? 'لا توجد شروط مطابقة لمعايير البحث أو التصفية.'
              : 'لا توجد شروط بعد: لن يُقترح هذا التشخيص في أي تحليل.'
          }
          emptyDescription={
            hasActiveFilters
              ? 'حاول تعديل عبارة البحث أو تغيير المستهدف.'
              : 'اضغط «شرط جديد» لإضافة معيار اقتراح.'
          }
          emptyAction={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                مسح الفلاتر
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                + شرط جديد
              </button>
            )
          }
          onRowClick={openEdit}
        />

        <ListPage.Pagination
          page={safePage}
          limit={PAGE_SIZE}
          total={rules.length}
          onPageChange={setPage}
          showSinglePage
        />
      </ListPage.Card>

      <RuleFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        diagnosisId={diagnosisId}
        diagnosis={diagnosis}
        rule={editingRule}
        subjects={subjects}
        onSuccess={(message) => {
          toast({ title: message });
          loadRules();
        }}
      />

      <OdooConfirmDialog
        open={archiveRuleId !== null}
        onOpenChange={(open) => !open && setArchiveRuleId(null)}
        variant="danger"
        title="أرشفة هذا الشرط"
        description="هل أنت متأكد من رغبتك في أرشفة هذا الشرط؟ لن يُستخدم في اقتراح هذا التشخيص بعد الآن."
        confirmLabel="تأكيد الأرشفة"
        onConfirm={handleArchive}
      />
    </ListPage>
  );
}
