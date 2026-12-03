'use client';

import { useEffect, useState } from 'react';
import { Check, Eye, Pencil, SlidersHorizontal, Users } from 'lucide-react';
import {
  type AnalysisRuleInput,
  type AnalysisRuleView,
  type Condition,
  type DiagnosisView,
  formatLevelAr,
  formatStreamAr,
  type Level,
  LEVELS_BY_SCHOOL_TYPE,
  RULE_TARGET_AR,
  type RuleSubjectOption,
  type RuleTarget,
  type SchoolType,
  STREAMS_BY_LEVEL,
} from '@oriachad/shared';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import {
  ConditionEditor,
  sanitizeConditionsForScope,
} from '@/components/analyses/ConditionEditor';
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

function streamsFor(
  schoolType: AnalysisRuleInput['schoolType'],
  levelCodes: string[],
): string[] {
  const secLevels = LEVELS_BY_SCHOOL_TYPE.SECONDARY as readonly string[];
  const selectedSec = levelCodes.filter((l) => secLevels.includes(l));
  const targetLevels =
    selectedSec.length > 0
      ? selectedSec
      : schoolType === 'SECONDARY'
        ? [...secLevels]
        : [];
  return [
    ...new Set(
      targetLevels.flatMap((lvl) => STREAMS_BY_LEVEL[lvl as Level] ?? []),
    ),
  ];
}

function filterSubjectsByScope(
  subjects: RuleSubjectOption[],
  schoolType: AnalysisRuleInput['schoolType'],
  levelCodes: string[],
  streams: string[],
): RuleSubjectOption[] {
  return subjects.filter((s) => {
    if (!s.scopes || s.scopes.length === 0) return true;
    return s.scopes.some((sc) => {
      if (schoolType !== 'ALL' && sc.schoolType !== schoolType) return false;
      if (levelCodes.length > 0 && !levelCodes.includes(sc.levelCode)) return false;
      if (streams.length > 0 && (!sc.streamCode || !streams.includes(sc.streamCode))) {
        return false;
      }
      return true;
    });
  });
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
  subjects: RuleSubjectOption[];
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
  const [selectedStreams, setSelectedStreams] = useState<string[]>([]);
  const [preview, setPreview] = useState('');
  const [previewValid, setPreviewValid] = useState(true);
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
    setSelectedStreams([]);
    setPreview('');
    setPreviewValid(true);
  }, [open, rule, diagnosisId]);

  // Live text form of the draft, from the server's formatter.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      analysisRulesService
        .preview(draft)
        .then((r) => {
          if (!cancelled) {
            setPreview(r.textAr);
            setPreviewValid(true);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setPreview('شرط غير صالح: تحقق من الحدود.');
            setPreviewValid(false);
          }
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

  const analysisLabel =
    RULE_ANALYSES.find((a) => a.value === draft.analysis)?.label ??
    draft.analysis;
  const targetLabel = RULE_TARGET_AR[draft.target] ?? draft.target;
  const availableLevels = levelsFor(draft.schoolType);
  const allLevelsSelected =
    availableLevels.length > 0 &&
    availableLevels.every((l) => draft.levelCodes.includes(l));
  const availableStreams = streamsFor(draft.schoolType, draft.levelCodes);
  const allStreamsSelected =
    availableStreams.length > 0 &&
    availableStreams.every((s) => selectedStreams.includes(s));
  const filteredSubjects = filterSubjectsByScope(
    subjects,
    draft.schoolType,
    draft.levelCodes,
    selectedStreams,
  );

  const updateScope = (
    next: Partial<Pick<AnalysisRuleInput, 'analysis' | 'target' | 'schoolType' | 'levelCodes'>>,
    nextStreams = selectedStreams,
  ) => {
    const analysis = next.analysis ?? draft.analysis;
    const target = next.target ?? draft.target;
    const schoolType = next.schoolType ?? draft.schoolType;
    const levelCodes = next.levelCodes ?? draft.levelCodes;
    const validStreams = streamsFor(schoolType, levelCodes);
    const cleanedStreams = nextStreams.filter((s) => validStreams.includes(s));
    const scopedSubjects = filterSubjectsByScope(
      subjects,
      schoolType,
      levelCodes,
      cleanedStreams,
    );
    const fallbackSubject = scopedSubjects[0]?.code ?? subjects[0]?.code ?? 'MATH';
    const allowedCodes = new Set(scopedSubjects.map((s) => s.code));

    setSelectedStreams(cleanedStreams);
    setDraft({
      ...draft,
      analysis,
      target,
      schoolType,
      levelCodes,
      proposeGroup: target === 'STUDENT' ? draft.proposeGroup : false,
      conditions: sanitizeConditionsForScope(
        draft.conditions,
        analysis,
        target,
        fallbackSubject,
        allowedCodes,
      ),
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-3xl p-0 flex flex-col max-h-[90vh] overflow-hidden gap-0">
        {/* Header */}
        <DialogHeader className="px-6 py-4 pe-12 border-b border-slate-100 bg-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 flex items-center justify-center shrink-0">
              {isEditing ? (
                <Pencil className="size-4" aria-hidden="true" />
              ) : (
                <SlidersHorizontal className="size-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-base sm:text-lg font-bold text-slate-900">
                  {isEditing ? 'تعديل شرط الاقتراح' : 'إضافة شرط اقتراح جديد'}
                </DialogTitle>
                {diagnosis?.categoryAr && (
                  <span className="inline-flex items-center rounded-md bg-violet-50 border border-violet-200/70 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                    {diagnosis.categoryAr}
                  </span>
                )}
              </div>
              <DialogDescription className="text-xs text-slate-500 mt-0.5 truncate">
                {diagnosis
                  ? diagnosis.titleAr
                  : 'تحديد المعايير الحسابية لاقتراح التشخيص آلياً'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Form Body + Footer */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col flex-1 min-h-0 overflow-hidden bg-slate-50/40"
        >
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
            {/* Section 1: Scope & Target */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-slate-900 text-[11px] font-bold text-white tabular-nums">
                    1
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    نطاق تطبيق الشرط
                  </span>
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  {analysisLabel} • {targetLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="rule-analysis"
                    className="block text-[11px] font-semibold text-slate-600"
                  >
                    التحليل
                  </label>
                  <select
                    id="rule-analysis"
                    value={draft.analysis}
                    onChange={(e) => updateScope({ analysis: e.target.value })}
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
                    className="block text-[11px] font-semibold text-slate-600"
                  >
                    يُطبّق على
                  </label>
                  <select
                    id="rule-target"
                    value={draft.target}
                    onChange={(e) =>
                      updateScope({ target: e.target.value as RuleTarget })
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
                    className="block text-[11px] font-semibold text-slate-600"
                  >
                    الطور الدراسي
                  </label>
                  <select
                    id="rule-school-type"
                    value={draft.schoolType}
                    onChange={(e) => {
                      const schoolType = e.target
                        .value as AnalysisRuleInput['schoolType'];
                      const allowed = levelsFor(schoolType);
                      updateScope({
                        schoolType,
                        levelCodes: draft.levelCodes.filter((l) =>
                          allowed.includes(l),
                        ),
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
                <fieldset className="space-y-2 pt-1 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2 pt-2">
                    <legend className="text-[11px] font-semibold text-slate-600">
                      المستويات المعنية
                      <span className="ms-1.5 font-normal text-slate-400">
                        (بدون اختيار = كل المستويات)
                      </span>
                    </legend>
                    <button
                      type="button"
                      onClick={() =>
                        updateScope({
                          levelCodes: allLevelsSelected ? [] : availableLevels,
                        })
                      }
                      className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 transition-colors"
                    >
                      {allLevelsSelected ? 'إلغاء الكل' : 'تحديد الكل'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {availableLevels.map((level) => {
                      const checked = draft.levelCodes.includes(level);
                      return (
                        <label
                          key={level}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                            checked
                              ? 'border-slate-800 bg-slate-900/5 text-slate-900'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              updateScope({
                                levelCodes: e.target.checked
                                  ? [...draft.levelCodes, level]
                                  : draft.levelCodes.filter((l) => l !== level),
                              })
                            }
                            className="h-3.5 w-3.5 rounded-full accent-slate-900"
                          />
                          <span>{formatLevelAr(level)}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              {/* Stream filter (secondary school / secondary levels) */}
              {availableStreams.length > 0 && (
                <fieldset className="space-y-2 pt-1 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2 pt-2">
                    <legend className="text-[11px] font-semibold text-slate-600">
                      الشعب المعنية
                      <span className="ms-1.5 font-normal text-slate-400">
                        (لتصفية المواد — بدون اختيار = كل الشعب)
                      </span>
                    </legend>
                    <button
                      type="button"
                      onClick={() =>
                        updateScope(
                          {},
                          allStreamsSelected ? [] : availableStreams,
                        )
                      }
                      className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 transition-colors"
                    >
                      {allStreamsSelected ? 'إلغاء الكل' : 'تحديد الكل'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {availableStreams.map((stream) => {
                      const checked = selectedStreams.includes(stream);
                      return (
                        <label
                          key={stream}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                            checked
                              ? 'border-slate-800 bg-slate-900/5 text-slate-900'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              updateScope(
                                {},
                                e.target.checked
                                  ? [...selectedStreams, stream]
                                  : selectedStreams.filter((s) => s !== stream),
                              )
                            }
                            className="h-3.5 w-3.5 rounded-full accent-slate-900"
                          />
                          <span>{formatStreamAr(stream)}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}
            </div>

            {/* Section 2: Conditions & Combine mode */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-slate-900 text-[11px] font-bold text-white tabular-nums">
                      2
                    </span>
                    <span className="text-xs font-bold text-slate-900">
                      الشروط والحدود الحسابية
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 ps-7">
                    اختر المؤشر أو المادة ثم حدد نوع المقارنة والقيمة
                  </p>
                </div>

                {/* Combine mode segmented control */}
                <fieldset className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                  <legend className="sr-only">ربط الشروط</legend>
                  <label
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      draft.combine === 'OR'
                        ? 'bg-slate-800 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <input
                      type="radio"
                      name="rule-combine"
                      checked={draft.combine === 'OR'}
                      onChange={() => setDraft({ ...draft, combine: 'OR' })}
                      className="sr-only"
                    />
                    <span>يكفي شرط واحد (أو)</span>
                  </label>
                  <label
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      draft.combine === 'AND'
                        ? 'bg-slate-800 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <input
                      type="radio"
                      name="rule-combine"
                      checked={draft.combine === 'AND'}
                      onChange={() => setDraft({ ...draft, combine: 'AND' })}
                      className="sr-only"
                    />
                    <span>تحقق الكل (و)</span>
                  </label>
                </fieldset>
              </div>

              <ConditionEditor
                analysis={draft.analysis}
                target={draft.target}
                conditions={draft.conditions}
                subjects={filteredSubjects}
                onChange={(conditions: Condition[]) =>
                  setDraft({ ...draft, conditions })
                }
              />
            </div>

            {/* Propose group option */}
            <label
              className={`flex items-center justify-between gap-3 p-4 rounded-2xl border text-xs transition-colors shadow-2xs ${
                draft.target !== 'STUDENT'
                  ? 'border-slate-200/70 bg-slate-50 text-slate-400 cursor-not-allowed'
                  : 'border-slate-200/90 bg-white text-slate-800 cursor-pointer hover:bg-slate-50/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">
                  <Users className="size-4" aria-hidden="true" />
                </div>
                <div className="space-y-0.5">
                  <span className="block font-bold text-slate-900">
                    اقتراح فوج إرشاد للتلاميذ المطابقين للشروط تلقائياً
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    {draft.target !== 'STUDENT'
                      ? 'متاح للتلميذ الفردي فقط'
                      : 'يتم تجميع التلاميذ الذين ينطبق عليهم الشرط تلقائياً لتشكيل فوج مرافقة جديد.'}
                  </span>
                </div>
              </div>
              <div className="relative inline-flex items-center shrink-0">
                <input
                  type="checkbox"
                  checked={draft.proposeGroup}
                  disabled={draft.target !== 'STUDENT'}
                  onChange={(e) =>
                    setDraft({ ...draft, proposeGroup: e.target.checked })
                  }
                  className="sr-only peer"
                />
                <div className="w-10 h-5.5 rounded-full bg-slate-200 peer-checked:bg-slate-900 peer-disabled:opacity-50 transition-colors after:content-[''] after:absolute after:top-0.5 after:start-0.5 after:h-4.5 after:w-4.5 after:rounded-full after:bg-white after:shadow-xs after:transition-transform peer-checked:after:translate-x-[-18px]" />
              </div>
            </label>

            {/* Live Preview */}
            {preview && (
              <div className="p-4 rounded-2xl bg-white border border-slate-200/90 space-y-2 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
                    <Eye className="size-3.5" aria-hidden="true" />
                    المعاينة النصية للشرط
                  </span>
                  <span
                    className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800"
                    dir="ltr"
                  >
                    {preview}
                  </span>
                </div>
                <p
                  className="text-xs text-slate-700 leading-relaxed"
                  dir="rtl"
                >
                  يُقترح التشخيص في{' '}
                  <span className="font-semibold text-slate-900">
                    {analysisLabel}
                  </span>{' '}
                  عند تحقق:{' '}
                  <span className="font-semibold text-slate-900">{preview}</span>
                  .
                </p>
              </div>
            )}
          </div>

          <div className="px-6 py-4 border-t border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span
                className={`h-2 w-2 rounded-full ${
                  previewValid ? 'bg-emerald-500' : 'bg-red-500'
                }`}
              />
              <span>
                {previewValid
                  ? `الشرط صالح وجاهز للحفظ (${draft.conditions.length} ${draft.conditions.length === 1 ? 'شرط' : 'شروط'})`
                  : 'تحقق من الحدود الحسابية للشرط'}
              </span>
            </div>
            <div className="flex items-center gap-2">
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
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-xs"
              >
                <Check className="size-3.5" aria-hidden="true" />
                <span>
                  {saving ? 'جاري الحفظ…' : isEditing ? 'حفظ التعديلات' : 'حفظ الشرط'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
