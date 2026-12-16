'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Archive, GitBranch, Plus } from 'lucide-react';
import {
  type AnalysisRuleView,
  type Condition,
  type DiagnosisView,
  formatLevelAr,
  formatStreamAr,
  metricNameAr,
  RULE_TARGET_AR,
  type RuleSubjectOption,
} from '@oriachad/shared';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { toast } from '@/components/ui/use-toast';
import { adminDiagnosesService } from '@/services/admin-diagnoses.service';
import { analysisRulesService } from '@/services/analysis-rules.service';
import {
  RULE_ANALYSES,
  RULE_SCHOOL_TYPES,
  RuleFormDialog,
} from './components/RuleFormDialog';

function formatConditionAr(
  c: Condition,
  analysis: string,
  subjectMap: Map<string, string>,
): string {
  const generalAr = analysis === 'TERM_ANALYSIS' ? 'معدل الفصل' : 'المعدل العام';
  const subName = (code?: string) =>
    code ? (subjectMap.get(code) ?? code) : '';

  let label: string;
  switch (c.metric.kind) {
    case 'GENERAL_AVERAGE':
      label = generalAr;
      break;
    case 'SUBJECT_AVERAGE':
      label = subName(c.metric.subject);
      break;
    case 'PROGRESS':
      label = c.metric.subject
        ? `تطور ${subName(c.metric.subject)}`
        : `تطور ${generalAr}`;
      break;
    case 'PASS_RATE':
      label = c.metric.subject
        ? `نسبة النجاح في ${subName(c.metric.subject)}`
        : 'نسبة النجاح';
      break;
    case 'WISH_PROFILE':
      label = `معدل ملمح الرغبة ${c.metric.wish}`;
      break;
    case 'WISH_PROFILE_RANK':
      label = `رتبة ملمح الرغبة ${c.metric.wish}`;
      break;
    case 'GRANTED_WISH':
      label = 'الرغبة الممنوحة';
      break;
    case 'WISH_SATISFIED_RATE':
      label = `نسبة استيفاء الرغبة ${c.metric.wish}`;
      break;
    case 'PROPOSAL_CHANGED':
      label = 'تغيّر الاقتراح';
      break;
    case 'WISH_PROFILE_DELTA':
      label = `تطور ملمح الرغبة ${c.metric.wish}`;
      break;
    case 'WISH_COMPATIBILITY':
      label = `توافق الرغبة ${c.metric.wish}`;
      break;
    case 'STATUS_DOWNGRADE':
      label = 'الانتقال إلى إعادة أو مغادرة متوقعة';
      break;
    case 'WAITING':
      label = 'في الانتظار';
      break;
    case 'UNTAPPED_PROFILE_GAP':
      label = 'فارق القدرة غير المستغلة';
      break;
    case 'PERSISTENT_MISSING':
      label = 'نقص مستمر في البيانات أو الرغبات';
      break;
    case 'WISH_CHANGES':
      label = 'عدد تغييرات الرغبات';
      break;
    case 'PROPOSAL_CHANGE_RATE':
      label = 'نسبة تغيّر الاقتراح';
      break;
    default:
      label = metricNameAr(c.metric, {});
      break;
  }

  const unit =
    c.metric.kind === 'PASS_RATE' ||
    c.metric.kind === 'WISH_SATISFIED_RATE' ||
    c.metric.kind === 'PROPOSAL_CHANGE_RATE'
      ? '%'
      : c.metric.kind === 'WISH_PROFILE_RANK' || c.metric.kind === 'GRANTED_WISH'
        ? 'رتبة'
        : 'نقطة';

  const { min, max } = c;
  if (min && max && min.inclusive && max.inclusive && min.value === max.value) {
    return `${label} يساوي ${min.value} ${unit}`;
  }
  if (min && max) {
    const minOp = min.inclusive ? 'أكبر أو يساوي' : 'أكبر من';
    const maxOp = max.inclusive ? 'وحتى' : 'وأقل من';
    return `${label} محصورة ${minOp} ${min.value} ${maxOp} ${max.value} ${unit}`;
  }
  if (min) {
    const minOp = min.inclusive ? 'أكبر أو يساوي' : 'أكبر من';
    return `${label} ${minOp} ${min.value} ${unit}`;
  }
  if (max) {
    const maxOp = max.inclusive ? 'أقل أو يساوي' : 'أقل من';
    return `${label} ${maxOp} ${max.value} ${unit}`;
  }
  return label;
}

function formatRuleConditionsAr(
  rule: AnalysisRuleView,
  subjectMap: Map<string, string>,
): string {
  if (rule.conditions.length === 0) return rule.textAr;
  const sep = rule.combine === 'AND' ? ' و ' : ' أو ';
  return rule.conditions
    .map((c) => formatConditionAr(c, rule.analysis, subjectMap))
    .join(sep);
}

/** "متى يُقترح هذا التشخيص": the analysis rules that lead to one diagnosis (2.26). */
export default function DiagnosisRulesPage() {
  const { id } = useParams<{ id: string }>();
  const diagnosisId = Number(id);

  const [diagnosis, setDiagnosis] = useState<DiagnosisView | null>(null);
  const [rules, setRules] = useState<AnalysisRuleView[]>([]);
  const [subjects, setSubjects] = useState<RuleSubjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Modal & archive state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AnalysisRuleView | null>(null);
  const [archiveRuleId, setArchiveRuleId] = useState<number | null>(null);

  const loadRules = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    analysisRulesService
      .list({ diagnosisId })
      .then((list) => {
        if (!cancelled) setRules(list);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setLoadError(e instanceof Error ? e.message : 'فشل التحميل.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [diagnosisId]);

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

  const subjectMap = new Map(subjects.map((s) => [s.code, s.nameAr]));

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6" dir="rtl">
      {/* Page Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <nav
            aria-label="مسار التنقل"
            className="flex items-center gap-1.5 text-xs text-slate-400"
          >
            <Link
              href="/admin/diagnoses"
              className="hover:text-slate-700 transition-colors"
            >
              دليل التشخيص
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-slate-600">
              شروط الاقتراح التلقائي
            </span>
          </nav>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {diagnosis
              ? `شروط اقتراح: ${diagnosis.titleAr}`
              : 'شروط اقتراح التشخيص'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            ضبط القواعد الحسابية والتحليلية التي تطلق اقتراح هذا التشخيص تلقائياً أثناء تحليل النتائج
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#1e3a5f] px-4 text-xs font-semibold text-white hover:bg-[#172e4d] transition-colors shadow-xs shrink-0"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>إضافة شرط اقتراح جديد</span>
        </button>
      </header>

      {/* Registered Rules Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <GitBranch className="size-4 text-slate-600" aria-hidden="true" />
            <span>الشروط المسجلة ({rules.length})</span>
          </div>
          <span className="text-xs text-slate-400">
            انقر على أي شرط لتعديله
          </span>
        </div>

        {loading ? (
          <div className="px-5 py-12 text-center text-xs text-slate-500">
            جاري تحميل شروط الاقتراح…
          </div>
        ) : loadError ? (
          <div className="px-5 py-10 text-center space-y-3">
            <p className="text-xs font-medium text-red-600">{loadError}</p>
            <button
              type="button"
              onClick={loadRules}
              className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : rules.length === 0 ? (
          <div className="px-5 py-12 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-700">
              لا توجد شروط بعد: لن يُقترح هذا التشخيص في أي تحليل.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#1e3a5f] px-4 text-xs font-semibold text-white hover:bg-[#172e4d] transition-colors"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>إضافة شرط اقتراح جديد</span>
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rules.map((r) => {
              const analysisLabel =
                RULE_ANALYSES.find((a) => a.value === r.analysis)?.label ??
                r.analysis;
              const targetLabel = RULE_TARGET_AR[r.target] ?? r.target;
              const schoolLabel =
                RULE_SCHOOL_TYPES.find((s) => s.value === r.schoolType)
                  ?.label ?? r.schoolType;
              const baseScope =
                r.levelCodes.length > 0
                  ? `${schoolLabel}: ${r.levelCodes.map(formatLevelAr).join('، ')}`
                  : `${schoolLabel} (كل المستويات)`;
              const scopeText =
                (r.streamCodes?.length ?? 0) > 0
                  ? `${baseScope} · ${r.streamCodes!.map(formatStreamAr).join('، ')}`
                  : baseScope;

              const ruleDesc = formatRuleConditionsAr(r, subjectMap);

              return (
                <li
                  key={r.id}
                  onClick={() => openEdit(r)}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 sm:h-[84px] hover:bg-slate-50/70 cursor-pointer transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-1.5 overflow-hidden">
                      <span className="inline-flex shrink-0 items-center rounded-md border border-sky-200/70 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                        {analysisLabel}
                      </span>
                      <span className="inline-flex shrink-0 items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {targetLabel}
                      </span>
                      <span
                        title={scopeText}
                        className="inline-flex min-w-0 truncate items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                      >
                        {scopeText}
                      </span>
                      {r.proposeGroup && (
                        <span className="inline-flex shrink-0 items-center rounded-md border border-emerald-200/70 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          اقتراح فوج تلقائي
                        </span>
                      )}
                    </div>
                    <p
                      title={ruleDesc}
                      className="text-sm font-bold text-slate-900 truncate"
                    >
                      {ruleDesc}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span
                      dir="ltr"
                      title={r.textAr}
                      className="inline-block max-w-[220px] lg:max-w-[280px] truncate rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-600"
                    >
                      {r.textAr}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      className="inline-flex h-8 items-center justify-center rounded-lg border border-sky-200/60 bg-sky-50/80 px-3 text-xs font-semibold text-sky-700 hover:bg-sky-100 transition-colors"
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      aria-label="أرشفة الشرط"
                      title="أرشفة الشرط"
                      onClick={() => setArchiveRuleId(r.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors"
                    >
                      <Archive className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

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
    </div>
  );
}
