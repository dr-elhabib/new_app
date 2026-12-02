'use client';

import { useEffect, useState } from 'react';
import { Eye, GitBranch, Pencil, Plus } from 'lucide-react';
import {
  type AnalysisRuleInput,
  type AnalysisRuleView,
  type Condition,
  type DiagnosisView,
  LEVELS_BY_SCHOOL_TYPE,
  RULE_TARGET_AR,
  type RuleTarget,
  type SchoolType,
} from '@oriachad/shared';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import { ConditionEditor } from '@/components/analyses/ConditionEditor';
import { analysisRulesService } from '@/services/analysis-rules.service';

export const RULE_ANALYSES = [
  { value: 'PAST_SCHOOLING', label: 'الماضي الدراسي' },
  { value: 'TERM_ANALYSIS', label: 'تحليل نتائج الفصل' },
];

/** Levels a rule of this school type may be limited to (D9); 'ALL' offers every level. */
function levelsFor(schoolType: AnalysisRuleInput['schoolType']): string[] {
  if (schoolType === 'ALL') return Object.values(LEVELS_BY_SCHOOL_TYPE).flat();
  return [...LEVELS_BY_SCHOOL_TYPE[schoolType as SchoolType]];
}

export const RULE_SCHOOL_TYPES = [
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
  levelCodes: [],
});

const SELECT_CLASS =
  'block w-full h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 transition-colors';

export interface RuleFormDialogProps {
  open: boolean;
  onClose: () => void;
  diagnosisId: number;
  diagnosis: DiagnosisView | null;
  rule: AnalysisRuleView | null;
  subjects: Array<{ code: string; nameAr: string }>;
  onSuccess: (message: string) => void;
}

/**
 * Self-contained modal dialog for creating or editing an automatic diagnosis rule.
 */
export function RuleFormDialog({
  open,
  onClose,
  diagnosisId,
  diagnosis,
  rule,
  subjects,
  onSuccess,
}: RuleFormDialogProps) {
  const isEditing = rule !== null;
  const [draft, setDraft] = useState<AnalysisRuleInput>(() =>
    emptyDraft(diagnosisId),
  );
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);

  // Sync draft state when opening or switching target rule
  useEffect(() => {
    if (!open) return;
    if (rule) {
      setDraft({
        analysis: rule.analysis,
        schoolType: rule.schoolType,
        target: rule.target,
        combine: rule.combine,
        conditions: rule.conditions,
        diagnosisId: rule.diagnosisId,
        proposeGroup: rule.proposeGroup,
        levelCodes: rule.levelCodes,
      });
    } else {
      setDraft(emptyDraft(diagnosisId));
    }
    setPreview('');
  }, [open, rule, diagnosisId]);

  // Live text form of the draft, from the server's formatter.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      analysisRulesService
        .preview(draft)
        .then((r) => {
          if (!cancelled) setPreview(r.textAr);
        })
        .catch(() => {
          if (!cancelled) setPreview('شرط غير صالح: تحقق من الحدود.');
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, draft]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (rule) {
        await analysisRulesService.update(rule.id, draft);
      } else {
        await analysisRulesService.create(draft);
      }
      onSuccess(isEditing ? 'تم تحديث الشرط بنجاح.' : 'تم إنشاء الشرط بنجاح.');
      onClose();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'تعذّر حفظ الشرط.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-3xl p-0 flex flex-col max-h-[90vh] overflow-hidden gap-0">
        {/* Header */}
        <DialogHeader className="px-6 py-4 pe-12 border-b border-slate-100 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              {isEditing ? (
                <Pencil className="size-4" aria-hidden="true" />
              ) : (
                <Plus className="size-4" aria-hidden="true" />
              )}
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold text-slate-900">
                {isEditing ? 'تعديل شرط الاقتراح' : 'إضافة شرط اقتراح جديد'}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                {diagnosis
                  ? `${diagnosis.categoryAr} — ${diagnosis.titleAr}`
                  : 'تحديد المعايير الحسابية لاقتراح التشخيص آلياً'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Form Body + Footer */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col flex-1 min-h-0 overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-5">
            {/* Scope & Target */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="rule-analysis"
                  className="block text-xs font-semibold text-slate-700"
                >
                  التحليل
                </label>
                <select
                  id="rule-analysis"
                  value={draft.analysis}
                  onChange={(e) =>
                    setDraft({ ...draft, analysis: e.target.value })
                  }
                  className={SELECT_CLASS}
                >
                  {RULE_ANALYSES.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="rule-target"
                  className="block text-xs font-semibold text-slate-700"
                >
                  يُطبّق على
                </label>
                <select
                  id="rule-target"
                  value={draft.target}
                  onChange={(e) =>
                    setDraft({ ...draft, target: e.target.value as RuleTarget })
                  }
                  className={SELECT_CLASS}
                >
                  {Object.entries(RULE_TARGET_AR).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="rule-school-type"
                  className="block text-xs font-semibold text-slate-700"
                >
                  الطور الدراسي
                </label>
                <select
                  id="rule-school-type"
                  value={draft.schoolType}
                  onChange={(e) => {
                    const schoolType = e.target.value as AnalysisRuleInput['schoolType'];
                    const allowed = levelsFor(schoolType);
                    setDraft({
                      ...draft,
                      schoolType,
                      levelCodes: draft.levelCodes.filter((l) => allowed.includes(l)),
                    });
                  }}
                  className={SELECT_CLASS}
                >
                  {RULE_SCHOOL_TYPES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Level scope (term analysis only, D9) */}
            {draft.analysis === 'TERM_ANALYSIS' && (
              <fieldset className="space-y-1.5">
                <legend className="text-xs font-semibold text-slate-700">
                  المستويات المعنية
                  <span className="ms-1.5 font-normal text-slate-500">(بدون اختيار = كل المستويات)</span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {levelsFor(draft.schoolType).map((level) => (
                    <label
                      key={level}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={draft.levelCodes.includes(level)}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            levelCodes: e.target.checked
                              ? [...draft.levelCodes, level]
                              : draft.levelCodes.filter((l) => l !== level),
                          })
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300"
                      />
                      <span>{level}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {/* Combine mode */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">
                طريقة ربط الشروط
              </span>
              <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <legend className="sr-only">ربط الشروط</legend>
                <label
                  className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer text-xs font-semibold transition-colors ${
                    draft.combine === 'OR'
                      ? 'border-primary bg-primary/5 text-primary'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="rule-combine"
                    checked={draft.combine === 'OR'}
                    onChange={() => setDraft({ ...draft, combine: 'OR' })}
                  />
                  <span>يكفي تحقق شرط واحد (أو)</span>
                </label>
                <label
                  className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer text-xs font-semibold transition-colors ${
                    draft.combine === 'AND'
                      ? 'border-primary bg-primary/5 text-primary'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="rule-combine"
                    checked={draft.combine === 'AND'}
                    onChange={() => setDraft({ ...draft, combine: 'AND' })}
                  />
                  <span>يجب تحقق جميع الشروط (و)</span>
                </label>
              </fieldset>
            </div>

            {/* Conditions */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <GitBranch className="size-3.5 text-slate-400" aria-hidden="true" />
                  الشروط والحدود الحسابية
                </span>
                <span className="text-[11px] text-slate-500">
                  اترك أحد الحدين فارغاً لعدم تقييده
                </span>
              </div>
              <ConditionEditor
                analysis={draft.analysis}
                conditions={draft.conditions}
                subjects={subjects}
                onChange={(conditions: Condition[]) =>
                  setDraft({ ...draft, conditions })
                }
              />
            </div>

            {/* Propose group option */}
            <label
              className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-xs transition-colors ${
                draft.target !== 'STUDENT'
                  ? 'border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed'
                  : 'border-slate-200 bg-white text-slate-800 cursor-pointer hover:bg-slate-50/50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={draft.proposeGroup}
                  disabled={draft.target !== 'STUDENT'}
                  onChange={(e) =>
                    setDraft({ ...draft, proposeGroup: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span className="font-semibold">
                  اقتراح فوج إرشاد للتلاميذ المطابقين للشروط تلقائياً
                </span>
              </div>
              {draft.target !== 'STUDENT' && (
                <span className="text-[11px] text-slate-400 shrink-0">
                  متاح للتلميذ الفردي فقط
                </span>
              )}
            </label>

            {/* Live Preview */}
            {preview && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
                  <Eye className="size-3.5" aria-hidden="true" />
                  المعاينة النصية للشرط:
                </span>
                <p
                  className="font-mono text-xs text-slate-900 font-semibold leading-relaxed"
                  dir="rtl"
                >
                  {preview}
                </p>
              </div>
            )}
          </div>

          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-xs"
            >
              {saving ? 'جاري الحفظ…' : isEditing ? 'حفظ التعديلات' : 'حفظ الشرط'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
