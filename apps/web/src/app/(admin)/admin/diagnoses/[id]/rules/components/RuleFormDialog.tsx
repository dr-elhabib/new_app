'use client';

import { useEffect, useState } from 'react';
import { Check, Eye, Pencil, SlidersHorizontal, Users, Zap } from 'lucide-react';
import {
  ANALYSIS_RULE_META,
  type AnalysisRuleInput,
  type AnalysisRuleView,
  type Condition,
  type DiagnosisView,
  formatLevelAr,
  formatStreamAr,
  type Level,
  LEVELS_BY_SCHOOL_TYPE,
  maxWishRankForRule,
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
import { Switch } from '@/components/ui/form/switch';
import { toast } from '@/components/ui/use-toast';
import {
  ConditionEditor,
  sanitizeConditionsForScope,
} from '@/components/analyses/ConditionEditor';
import { analysisRulesService } from '@/services/analysis-rules.service';

export const RULE_ANALYSES = [
  { value: 'PAST_SCHOOLING', label: 'الماضي الدراسي' },
  { value: 'TERM_ANALYSIS', label: 'تحليل نتائج الفصل' },
  { value: 'STREAM_FIT', label: 'التوجيه المسبق' },
  { value: 'PROGRESSIVE_ORIENTATION', label: 'التوجيه التدريجي' },
  { value: 'EDUCATIONAL_ORGANIZATION', label: 'التنظيم التربوي' },
];

interface RulePreset {
  label: string;
  combine: 'AND' | 'OR';
  conditions: Condition[];
}

function presetsForRule(
  analysis: string,
  target: RuleTarget,
  fallbackSubject: string,
): RulePreset[] {
  const isStudent = target === 'STUDENT';
  if (analysis === 'PAST_SCHOOLING') {
    if (isStudent) {
      return [
        {
          label: 'ضعف عام (< 10)',
          combine: 'AND',
          conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } }],
        },
        {
          label: 'تعثر في المادة (< 10)',
          combine: 'AND',
          conditions: [{ metric: { kind: 'SUBJECT_AVERAGE', subject: fallbackSubject }, max: { value: 10, inclusive: false } }],
        },
        {
          label: 'تفوق (≥ 15)',
          combine: 'AND',
          conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, min: { value: 15, inclusive: true } }],
        },
      ];
    }
    return [
      {
        label: 'نسبة نجاح ضعيفة (< 50%)',
        combine: 'AND',
        conditions: [{ metric: { kind: 'PASS_RATE' }, max: { value: 50, inclusive: false } }],
      },
      {
        label: 'معدل مجموعة منخفض (< 10)',
        combine: 'AND',
        conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } }],
      },
    ];
  }
  if (analysis === 'TERM_ANALYSIS') {
    if (isStudent) {
      return [
        {
          label: 'تراجع حاد (≤ -2)',
          combine: 'AND',
          conditions: [{ metric: { kind: 'PROGRESS' }, max: { value: -2, inclusive: true } }],
        },
        {
          label: 'تحسن ملحوظ (≥ +1.5)',
          combine: 'AND',
          conditions: [{ metric: { kind: 'PROGRESS' }, min: { value: 1.5, inclusive: true } }],
        },
        {
          label: 'معدل فصل ضعيف (< 10)',
          combine: 'AND',
          conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } }],
        },
      ];
    }
    return [
      {
        label: 'تراجع جماعي (≤ -1)',
        combine: 'AND',
        conditions: [{ metric: { kind: 'PROGRESS' }, max: { value: -1, inclusive: true } }],
      },
      {
        label: 'نسبة نجاح حرجة (< 50%)',
        combine: 'AND',
        conditions: [{ metric: { kind: 'PASS_RATE' }, max: { value: 50, inclusive: false } }],
      },
    ];
  }
  if (analysis === 'STREAM_FIT') {
    if (isStudent) {
      return [
        {
          label: 'غير موجه (= 0)',
          combine: 'AND',
          conditions: [
            {
              metric: { kind: 'GRANTED_WISH' },
              min: { value: 0, inclusive: true },
              max: { value: 0, inclusive: true },
            },
          ],
        },
        {
          label: 'ملمح الرغبة 1 ضعيف (< 10)',
          combine: 'AND',
          conditions: [{ metric: { kind: 'WISH_PROFILE', wish: 1 }, max: { value: 10, inclusive: false } }],
        },
        {
          label: 'توجيه للرغبة 1 (ممنوحة = 1)',
          combine: 'AND',
          conditions: [
            {
              metric: { kind: 'GRANTED_WISH' },
              min: { value: 1, inclusive: true },
              max: { value: 1, inclusive: true },
            },
          ],
        },
      ];
    }
    return [
      {
        label: 'استيفاء الرغبة 1 منخفض (< 50%)',
        combine: 'AND',
        conditions: [{ metric: { kind: 'WISH_SATISFIED_RATE', wish: 1 }, max: { value: 50, inclusive: false } }],
      },
    ];
  }
  if (analysis === 'EDUCATIONAL_ORGANIZATION') {
    if (isStudent) {
      return [
        {
          label: 'إعادة متوقعة (= نعم)',
          combine: 'AND',
          conditions: [{ metric: { kind: 'EXPECTED_REPEAT' }, min: { value: 1, inclusive: true } }],
        },
        {
          label: 'قريب من عتبة الانتقال (-0.5 إلى 0)',
          combine: 'AND',
          conditions: [
            {
              metric: { kind: 'PROMOTION_GAP' },
              min: { value: -0.5, inclusive: true },
              max: { value: 0, inclusive: false },
            },
          ],
        },
        {
          label: 'مغادرة متوقعة (= نعم)',
          combine: 'AND',
          conditions: [{ metric: { kind: 'EXPECTED_LEAVE' }, min: { value: 1, inclusive: true } }],
        },
      ];
    }
    if (target === 'CLASS') {
      return [
        {
          label: 'نسبة إعادة مرتفعة (≥ 20%)',
          combine: 'AND',
          conditions: [{ metric: { kind: 'REPEAT_RATE' }, min: { value: 20, inclusive: true } }],
        },
      ];
    }
    return [
      {
        label: 'عجز في الأفواج (≥ 1)',
        combine: 'AND',
        conditions: [{ metric: { kind: 'GROUP_SHORTFALL' }, min: { value: 1, inclusive: true } }],
      },
      {
        label: 'تلاميذ دون مقعد (≥ 1)',
        combine: 'AND',
        conditions: [{ metric: { kind: 'SEATLESS_STUDENTS' }, min: { value: 1, inclusive: true } }],
      },
      {
        label: 'نسبة إعادة مرتفعة (≥ 20%)',
        combine: 'AND',
        conditions: [{ metric: { kind: 'REPEAT_RATE' }, min: { value: 20, inclusive: true } }],
      },
    ];
  }
  return [];
}

const SCHOOL_TYPE_GROUPS: Array<{
  key: 'PRIMARY' | 'MIDDLE' | 'SECONDARY';
  label: string;
}> = [
  { key: 'PRIMARY', label: 'الابتدائي' },
  { key: 'MIDDLE', label: 'المتوسط' },
  { key: 'SECONDARY', label: 'الثانوي' },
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
  streamCodes: [],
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
        streamCodes: rule.streamCodes ?? [],
      });
    } else {
      setDraft(emptyDraft(diagnosisId));
    }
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
  const selectedStreams = draft.streamCodes ?? [];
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
    next: Partial<
      Pick<AnalysisRuleInput, 'analysis' | 'target' | 'schoolType' | 'levelCodes' | 'streamCodes'>
    >,
    nextStreams?: string[],
  ) => {
    const analysis = next.analysis ?? draft.analysis;
    const rawTarget = next.target ?? draft.target;
    const allowedTargets = ANALYSIS_RULE_META[analysis]?.allowedTargets ?? [];
    const target =
      allowedTargets.length > 0 && !allowedTargets.includes(rawTarget)
        ? ('STUDENT' as RuleTarget)
        : rawTarget;
    const schoolType = next.schoolType ?? draft.schoolType;
    const levelCodes = next.levelCodes ?? draft.levelCodes;
    const validStreams = streamsFor(schoolType, levelCodes);
    const cleanedStreams = (nextStreams ?? next.streamCodes ?? selectedStreams).filter((s) =>
      validStreams.includes(s),
    );
    const scopedSubjects = filterSubjectsByScope(
      subjects,
      schoolType,
      levelCodes,
      cleanedStreams,
    );
    const fallbackSubject = scopedSubjects[0]?.code ?? subjects[0]?.code ?? 'MATH';
    const allowedCodes = new Set(scopedSubjects.map((s) => s.code));

    setDraft({
      ...draft,
      analysis,
      target,
      schoolType,
      levelCodes,
      streamCodes: cleanedStreams,
      proposeGroup: target === 'STUDENT' ? draft.proposeGroup : false,
      conditions: sanitizeConditionsForScope(
        draft.conditions,
        analysis,
        target,
        fallbackSubject,
        allowedCodes,
        maxWishRankForRule(schoolType, levelCodes),
      ),
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-6xl w-[96vw] p-0 flex flex-col max-h-[92vh] overflow-visible gap-0">
        {/* Header */}
        <DialogHeader className="px-6 py-4 pe-12 border-b border-slate-100 bg-white rounded-t-xl shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 flex items-center justify-center shrink-0">
              {isEditing ? (
                <Pencil className="size-4" aria-hidden="true" />
              ) : (
                <SlidersHorizontal className="size-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex flex-wrap items-center gap-2">
              <DialogTitle className="text-base sm:text-lg font-bold text-slate-900">
                {isEditing ? 'تعديل شرط الاقتراح' : 'إضافة شرط اقتراح جديد'}
              </DialogTitle>
              {diagnosis?.categoryAr && (
                <span className="inline-flex items-center rounded-md bg-violet-50 border border-violet-200/70 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                  {diagnosis.categoryAr}
                </span>
              )}
              <DialogDescription className="text-xs text-slate-500 truncate">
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
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Right Column (RTL): Scope & Propose Group */}
              <div className="lg:col-span-5 space-y-4">
                {/* Section 1: Scope & Target */}
                <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-4 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#1e3a5f] text-[11px] font-bold text-white tabular-nums">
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

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
                        {Object.entries(RULE_TARGET_AR)
                          .filter(([k]) => {
                            const allowed = ANALYSIS_RULE_META[draft.analysis]?.allowedTargets;
                            return !allowed || allowed.includes(k as RuleTarget);
                          })
                          .map(([k, v]) => (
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

                  {/* Level scope (term analysis & stream fit, D9) */}
                  {ANALYSIS_RULE_META[draft.analysis]?.supportsLevels && (
                    <fieldset className="space-y-2.5 pt-1 border-t border-slate-100">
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

                      {draft.schoolType === 'ALL' ? (
                        <div className="space-y-2">
                          {SCHOOL_TYPE_GROUPS.map((group) => {
                            const groupLevels = LEVELS_BY_SCHOOL_TYPE[group.key];
                            return (
                              <div
                                key={group.key}
                                className="flex flex-wrap items-center gap-1.5"
                              >
                                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-500 min-w-[52px] justify-center">
                                  {group.label}
                                </span>
                                {groupLevels.map((level) => {
                                  const checked = draft.levelCodes.includes(level);
                                  return (
                                    <label
                                      key={level}
                                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                                        checked
                                          ? 'border-[#1e3a5f] bg-sky-50/70 text-[#1e3a5f]'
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
                                        className="h-3.5 w-3.5 rounded accent-[#1e3a5f]"
                                      />
                                      <span>{formatLevelAr(level)}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {availableLevels.map((level) => {
                            const checked = draft.levelCodes.includes(level);
                            return (
                              <label
                                key={level}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                                  checked
                                    ? 'border-[#1e3a5f] bg-sky-50/70 text-[#1e3a5f]'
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
                                  className="h-3.5 w-3.5 rounded accent-[#1e3a5f]"
                                />
                                <span>{formatLevelAr(level)}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </fieldset>
                  )}

                  {/* Stream filter (secondary school / secondary levels) */}
                  {availableStreams.length > 0 && (
                    <fieldset className="space-y-2 pt-1 border-t border-slate-100">
                      <div className="flex items-center justify-between gap-2 pt-2">
                        <legend className="text-[11px] font-semibold text-slate-600">
                          الشعب المعنية
                          <span className="ms-1.5 font-normal text-slate-400">
                            (بدون اختيار = كل الشعب)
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
                      <div className="flex flex-wrap gap-1.5">
                        {availableStreams.map((stream) => {
                          const checked = selectedStreams.includes(stream);
                          return (
                            <label
                              key={stream}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                                checked
                                  ? 'border-[#1e3a5f] bg-sky-50/70 text-[#1e3a5f]'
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
                                className="h-3.5 w-3.5 rounded accent-[#1e3a5f]"
                              />
                              <span>{formatStreamAr(stream)}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  )}
                </div>

                {/* Propose group option */}
                <div
                  className={`flex items-center justify-between gap-3 p-4 rounded-2xl border text-xs transition-colors shadow-2xs ${
                    draft.target !== 'STUDENT'
                      ? 'border-slate-200/70 bg-slate-50 text-slate-400 cursor-not-allowed'
                      : 'border-slate-200/90 bg-white text-slate-800 hover:bg-slate-50/50'
                  }`}
                >
                  <label
                    htmlFor="rule-propose-group"
                    className={`flex items-center gap-3 flex-1 ${
                      draft.target !== 'STUDENT' ? 'cursor-not-allowed' : 'cursor-pointer'
                    }`}
                  >
                    <div className="h-8 w-8 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">
                      <Users className="size-4" aria-hidden="true" />
                    </div>
                    <div className="space-y-0.5">
                      <span className="block font-bold text-slate-900">
                        اقتراح فوج إرشاد للتلاميذ المطابقين تلقائياً
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {draft.target !== 'STUDENT'
                          ? 'متاح للتلميذ الفردي فقط'
                          : 'تجميع التلاميذ المطابقين تلقائياً لتشكيل فوج مرافقة جديد.'}
                      </span>
                    </div>
                  </label>
                  <Switch
                    id="rule-propose-group"
                    checked={draft.proposeGroup}
                    disabled={draft.target !== 'STUDENT'}
                    onCheckedChange={(checked) =>
                      setDraft({ ...draft, proposeGroup: checked })
                    }
                    aria-label="اقتراح فوج إرشاد للتلاميذ المطابقين تلقائياً"
                  />
                </div>
              </div>

              {/* Left Column (RTL): Conditions & Live Preview */}
              <div className="lg:col-span-7 space-y-4">
                {/* Section 2: Conditions & Combine mode */}
                <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-4 shadow-2xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#1e3a5f] text-[11px] font-bold text-white tabular-nums">
                          2
                        </span>
                        <span className="text-xs font-bold text-slate-900">
                          الشروط والحدود الحسابية
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 ps-7">
                        ابحث واختر المؤشر أو المادة ثم حدد المقارنة والقيمة
                      </p>
                    </div>

                    {/* Combine mode segmented control */}
                    <fieldset className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                      <legend className="sr-only">ربط الشروط</legend>
                      <label
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                          draft.combine === 'OR'
                            ? 'bg-[#1e3a5f] text-white shadow-2xs'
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
                            ? 'bg-[#1e3a5f] text-white shadow-2xs'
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

                  {/* Quick condition presets per analysis */}
                  {(() => {
                    const fallback = filteredSubjects[0]?.code ?? subjects[0]?.code ?? 'MATH';
                    const presets = presetsForRule(draft.analysis, draft.target, fallback);
                    if (presets.length === 0) return null;
                    return (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 me-1">
                          <Zap className="size-3 text-amber-500" aria-hidden="true" />
                          قوالب سريعة:
                        </span>
                        {presets.map((p) => (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                combine: p.combine,
                                conditions: p.conditions,
                              })
                            }
                            className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition-colors"
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    );
                  })()}

                  <ConditionEditor
                    analysis={draft.analysis}
                    target={draft.target}
                    schoolType={draft.schoolType}
                    levelCodes={draft.levelCodes}
                    conditions={draft.conditions}
                    subjects={filteredSubjects}
                    onChange={(conditions: Condition[]) =>
                      setDraft({ ...draft, conditions })
                    }
                  />
                </div>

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
                      <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-900">
                        {preview}
                      </span>
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="px-6 py-4 border-t border-slate-200/80 bg-white rounded-b-xl flex flex-wrap items-center justify-between gap-3 shrink-0">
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
                type="submit"
                disabled={saving}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#1e3a5f] px-5 text-xs font-semibold text-white hover:bg-[#172e4d] disabled:opacity-50 transition-colors shadow-xs"
              >
                <Check className="size-3.5" aria-hidden="true" />
                <span>
                  {saving ? 'جاري الحفظ…' : isEditing ? 'حفظ التعديلات' : 'حفظ الشرط'}
                </span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                إلغاء
              </button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
