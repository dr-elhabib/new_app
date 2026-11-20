'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  type AnalysisRuleInput,
  type AnalysisRuleView,
  type Condition,
  type DiagnosisView,
  RULE_TARGET_AR,
  type RuleTarget,
} from '@oriachad/shared';
import { ConditionEditor } from '@/components/analyses/ConditionEditor';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { apiFetch } from '@/lib/api';

const ANALYSES = [{ value: 'PAST_SCHOOLING', label: 'الماضي الدراسي' }];
const SCHOOL_TYPES = [
  { value: 'ALL', label: 'كل الأطوار' },
  { value: 'MIDDLE', label: 'المتوسط' },
  { value: 'SECONDARY', label: 'الثانوي' },
] as const;

const emptyDraft = (diagnosisId: number): AnalysisRuleInput => ({
  analysis: 'PAST_SCHOOLING',
  schoolType: 'ALL',
  target: 'STUDENT',
  combine: 'OR',
  conditions: [
    {
      metric: { kind: 'SUBJECT_AVERAGE', subject: 'MATH' },
      min: { value: 10, inclusive: false },
      max: { value: 14, inclusive: true },
    },
  ],
  diagnosisId,
  proposeGroup: true,
});

/** "متى يُقترح هذا التشخيص": the analysis rules that lead to one diagnosis (2.26). */
export default function DiagnosisRulesPage() {
  const { id } = useParams<{ id: string }>();
  const diagnosisId = Number(id);
  const [diagnosis, setDiagnosis] = useState<DiagnosisView | null>(null);
  const [rules, setRules] = useState<AnalysisRuleView[]>([]);
  const [subjects, setSubjects] = useState<Array<{ code: string; nameAr: string }>>([]);
  const [draft, setDraft] = useState<AnalysisRuleInput | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [preview, setPreview] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [archiveRuleId, setArchiveRuleId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [targetFilter, setTargetFilter] = useState<string>('ALL');

  const load = useCallback(() => {
    apiFetch<DiagnosisView>(`/admin/diagnoses/${diagnosisId}`)
      .then(setDiagnosis)
      .catch(() => undefined);

    const params = new URLSearchParams({ diagnosisId: String(diagnosisId) });
    if (targetFilter !== 'ALL') params.set('target', targetFilter);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());

    apiFetch<AnalysisRuleView[]>(`/admin/analysis-rules?${params.toString()}`)
      .then(setRules)
      .catch((e: unknown) =>
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل التحميل.' }),
      );
  }, [diagnosisId, targetFilter, searchQuery]);

  useEffect(() => {
    load();
    apiFetch<Array<{ code: string; nameAr: string }>>('/admin/analysis-rules/subjects')
      .then(setSubjects)
      .catch(() => undefined);
  }, [load]);

  // Live text form of the draft, from the server's formatter.
  useEffect(() => {
    if (!draft) return;
    const timer = setTimeout(() => {
      apiFetch<{ textAr: string }>('/admin/analysis-rules/preview', {
        method: 'POST',
        body: JSON.stringify(draft),
      })
        .then((r) => setPreview(r.textAr))
        .catch(() => setPreview('شرط غير صالح: تحقق من الحدود.'));
    }, 300);
    return () => clearTimeout(timer);
  }, [draft]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    try {
      await apiFetch(editingId ? `/admin/analysis-rules/${editingId}` : '/admin/analysis-rules', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(draft),
      });
      setDraft(null);
      setEditingId(null);
      setMsg({ type: 'ok', text: 'حُفظ الشرط.' });
      load();
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'تعذّر الحفظ.' });
    }
  };

  const edit = (r: AnalysisRuleView) => {
    setEditingId(r.id);
    setDraft({
      analysis: r.analysis,
      schoolType: r.schoolType,
      target: r.target,
      combine: r.combine,
      conditions: r.conditions,
      diagnosisId: r.diagnosisId,
      proposeGroup: r.proposeGroup,
    });
  };

  const handleArchive = async () => {
    if (archiveRuleId === null) return;
    try {
      await apiFetch(`/admin/analysis-rules/${archiveRuleId}/archive`, { method: 'POST' });
      setArchiveRuleId(null);
      setMsg({ type: 'ok', text: 'تمت أرشفة الشرط بنجاح.' });
      load();
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشلت الأرشفة.' });
    }
  };

  const filterOptions = [
    { id: 'STUDENT', label: 'تلميذ فردي', active: targetFilter === 'STUDENT' },
    { id: 'CLASS', label: 'قسم كامل', active: targetFilter === 'CLASS' },
    { id: 'LEVEL', label: 'مستوى دراسي', active: targetFilter === 'LEVEL' },
  ];

  const activeFilters = [
    ...(targetFilter !== 'ALL'
      ? [{ id: targetFilter, label: RULE_TARGET_AR[targetFilter as RuleTarget] ?? targetFilter }]
      : []),
  ];

  const handleFilterToggle = (id: string) => {
    setTargetFilter(targetFilter === id ? 'ALL' : id);
  };

  const handleFilterRemove = () => {
    setTargetFilter('ALL');
  };

  const filteredRules = rules;

  return (
    <div className="space-y-4">
      <ControlPanel
        title={diagnosis ? `شروط اقتراح: ${diagnosis.titleAr}` : 'شروط اقتراح التشخيص'}
        subtitle="تعريف القواعد الحسابية والتحليلية التي تقترح هذا التشخيص للتلاميذ والأفواج آلياً."
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'دليل التشخيصات', href: '/admin/diagnoses' },
          { label: diagnosis ? diagnosis.titleAr : 'التشخيص' },
          { label: 'شروط الاقتراح' },
        ]}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="بحث في شروط الاقتراح..."
        filterOptions={filterOptions}
        onFilterToggle={handleFilterToggle}
        activeFilters={activeFilters}
        onFilterRemove={handleFilterRemove}
        primaryAction={{
          label: '+ شرط جديد',
          onClick: () => {
            setEditingId(null);
            setDraft(emptyDraft(diagnosisId));
          },
        }}
        secondaryActions={
          <Link
            href="/admin/diagnoses"
            className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
          >
            العودة للتشخيصات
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

      {/* Rules List Container */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-2xs space-y-3">
        <div className="border-b border-border pb-3">
          <h2 className="text-base font-bold text-foreground">
            الشروط والقواعد المؤدية إلى اقتراح هذا التشخيص
          </h2>
          {diagnosis && (
            <p className="text-xs text-muted-foreground mt-0.5">
              التشخيص المرتبط: {diagnosis.categoryAr} — {diagnosis.titleAr}
            </p>
          )}
        </div>

        {rules.length === 0 ? (
          <p className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
            لا توجد شروط بعد: لن يُقترح هذا التشخيص في أي تحليل. اضغط «+ شرط جديد» لإضافة معيار اقتراح.
          </p>
        ) : filteredRules.length === 0 ? (
          <p className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
            لا توجد شروط مطابقة لمعايير البحث أو التصفية.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {filteredRules.map((r) => (
              <li
                key={r.id}
                className="p-4 border border-border rounded-xl bg-muted/20 flex flex-wrap items-center justify-between gap-3 hover:bg-muted/40 transition-colors"
              >
                <div>
                  <div className="font-mono text-sm text-foreground font-semibold" dir="rtl">
                    {r.textAr}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                    <span className="font-medium text-foreground">
                      {ANALYSES.find((a) => a.value === r.analysis)?.label ?? r.analysis}
                    </span>
                    <span>·</span>
                    <span>{RULE_TARGET_AR[r.target]}</span>
                    <span>·</span>
                    <span>{SCHOOL_TYPES.find((s) => s.value === r.schoolType)?.label}</span>
                    {r.proposeGroup && (
                      <>
                        <span>·</span>
                        <span className="text-primary font-medium">يقترح فوجاً</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => edit(r)}
                    className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-card px-3 font-medium hover:bg-muted transition-colors"
                  >
                    تعديل
                  </button>
                  <button
                    type="button"
                    onClick={() => setArchiveRuleId(r.id)}
                    className="inline-flex h-8 items-center justify-center rounded-md border border-destructive/30 bg-destructive/5 px-3 font-medium text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    أرشفة
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Draft Rule Modal Dialog */}
      {draft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-foreground">
                {editingId ? 'تعديل شرط الاقتراح' : 'إضافة شرط اقتراح جديد'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  setEditingId(null);
                }}
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <form onSubmit={save} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1">التحليل</label>
                    <select
                      value={draft.analysis}
                      onChange={(e) => setDraft({ ...draft, analysis: e.target.value })}
                      className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      {ANALYSES.map((a) => (
                        <option key={a.value} value={a.value}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1">يُطبّق على</label>
                    <select
                      value={draft.target}
                      onChange={(e) => setDraft({ ...draft, target: e.target.value as RuleTarget })}
                      className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      {Object.entries(RULE_TARGET_AR).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1">الطور الدراسي</label>
                    <select
                      value={draft.schoolType}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          schoolType: e.target.value as AnalysisRuleInput['schoolType'],
                        })
                      }
                      className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      {SCHOOL_TYPES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    طريقة ربط الشروط
                  </label>
                  <fieldset className="flex gap-4 p-2.5 rounded-lg border border-border bg-muted/20 text-xs">
                    <legend className="sr-only">ربط الشروط</legend>
                    <label className="flex items-center gap-1.5 cursor-pointer font-medium">
                      <input
                        type="radio"
                        checked={draft.combine === 'OR'}
                        onChange={() => setDraft({ ...draft, combine: 'OR' })}
                      />
                      يكفي تحقق شرط واحد (أو)
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer font-medium">
                      <input
                        type="radio"
                        checked={draft.combine === 'AND'}
                        onChange={() => setDraft({ ...draft, combine: 'AND' })}
                      />
                      يجب تحقق جميع الشروط (و)
                    </label>
                  </fieldset>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-foreground">
                    الشروط والحدود الحسابية
                  </label>
                  <ConditionEditor
                    conditions={draft.conditions}
                    subjects={subjects}
                    onChange={(conditions: Condition[]) => setDraft({ ...draft, conditions })}
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-foreground pt-1">
                  <input
                    type="checkbox"
                    checked={draft.proposeGroup}
                    disabled={draft.target !== 'STUDENT'}
                    onChange={(e) => setDraft({ ...draft, proposeGroup: e.target.checked })}
                    className="rounded"
                  />
                  اقتراح فوج إرشاد للتلاميذ المطابقين للشروط تلقائياً
                </label>

                {preview && (
                  <div className="p-3 rounded-lg bg-muted/40 border border-border space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground block">
                      المعاينة النصية للشرط:
                    </span>
                    <p className="font-mono text-xs text-foreground font-semibold" dir="rtl">
                      {preview}
                    </p>
                  </div>
                )}
              </div>

              <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    setEditingId(null);
                  }}
                  className="rounded-md border border-input bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
                >
                  حفظ الشرط
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Archive Rule Confirm Dialog */}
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
