'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { type Condition, METRIC_BOUND_RANGE, type Metric, type RuleTarget } from '@oriachad/shared';

const MIN_OPS = [
  { value: 'lt', label: 'أكبر من' },
  { value: 'le', label: 'أكبر أو يساوي' },
] as const;

const MAX_OPS = [
  { value: 'le', label: 'إلى (شامل)' },
  { value: 'lt', label: 'أقل من' },
] as const;

type CompareMode = 'between' | 'gt' | 'lt';

const COMPARE_MODES: Array<{ value: CompareMode; label: string }> = [
  { value: 'between', label: 'محصور بين (نطاق)' },
  { value: 'gt', label: 'أكبر من' },
  { value: 'lt', label: 'أقل من' },
];

const compareModeOf = (c: Condition): CompareMode => {
  if (c.min && c.max) return 'between';
  if (c.min) return 'gt';
  return 'lt';
};

const INPUT_CLASS =
  'h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 disabled:opacity-40 disabled:bg-slate-50 transition-colors';

/** Select value of a metric: `GENERAL_AVERAGE`, `SUBJECT_AVERAGE:MATH`, `PROGRESS`, `PASS_RATE:MATH`… */
const metricValue = (m: Metric) => {
  if (m.kind === 'SUBJECT_AVERAGE' || m.kind === 'PROGRESS' || m.kind === 'PASS_RATE') {
    return m.subject ? `${m.kind}:${m.subject}` : m.kind;
  }
  if (m.kind === 'WISH_PROFILE' || m.kind === 'WISH_PROFILE_RANK' || m.kind === 'WISH_SATISFIED_RATE') {
    return `${m.kind}:${m.wish}`;
  }
  return m.kind;
};

function metricFrom(value: string): Metric {
  const [kind, param] = value.split(':') as [Metric['kind'], string | undefined];
  if (kind === 'SUBJECT_AVERAGE') return { kind, subject: param ?? '' };
  if (kind === 'PROGRESS' || kind === 'PASS_RATE') {
    return param ? { kind, subject: param } : { kind };
  }
  if (kind === 'WISH_PROFILE' || kind === 'WISH_PROFILE_RANK' || kind === 'WISH_SATISFIED_RATE') {
    const wish = Number(param);
    return { kind, wish: Number.isInteger(wish) && wish >= 1 ? wish : 1 };
  }
  if (kind === 'GRANTED_WISH') return { kind: 'GRANTED_WISH' };
  return { kind: 'GENERAL_AVERAGE' };
}

type MetricFilter = 'ALL' | 'AVERAGE' | 'PROGRESS' | 'PASS_RATE';

const metricFilterOf = (kind: Metric['kind']): Exclude<MetricFilter, 'ALL'> =>
  kind === 'PROGRESS' || kind === 'PASS_RATE' ? kind : 'AVERAGE';

function clampBound(
  b: Condition['min'],
  range: { min: number; max: number },
): Condition['min'] {
  if (!b) return undefined;
  return { ...b, value: Math.min(range.max, Math.max(range.min, b.value)) };
}

/**
 * Replaces conditions whose metric is invalid for the selected (analysis, target)
 * with the closest valid metric and clamps bounds into the new metric's range.
 */
export function sanitizeConditionsForScope(
  conditions: Condition[],
  analysis: string,
  target: RuleTarget | undefined,
  fallbackSubject: string,
  allowedSubjectCodes?: Set<string>,
): Condition[] {
  const isTerm = analysis === 'TERM_ANALYSIS';
  const subjectOnly = target === 'SUBJECT' || target === 'PROFESSOR';
  const allowPassRate = (isTerm || analysis === 'PAST_SCHOOLING') && target !== 'STUDENT';
  const pickSubject = (code: string | undefined) => {
    if (!code) return fallbackSubject;
    if (allowedSubjectCodes && allowedSubjectCodes.size > 0 && !allowedSubjectCodes.has(code)) {
      return fallbackSubject;
    }
    return code;
  };

  return conditions.map((c) => {
    let nextMetric: Metric = c.metric;
    if (c.metric.kind === 'GENERAL_AVERAGE' && subjectOnly) {
      nextMetric = { kind: 'SUBJECT_AVERAGE', subject: fallbackSubject };
    } else if (c.metric.kind === 'SUBJECT_AVERAGE') {
      const subject = pickSubject(c.metric.subject);
      if (subject !== c.metric.subject) {
        nextMetric = { kind: 'SUBJECT_AVERAGE', subject };
      }
    } else if (c.metric.kind === 'PROGRESS') {
      if (!isTerm) {
        nextMetric = c.metric.subject
          ? { kind: 'SUBJECT_AVERAGE', subject: pickSubject(c.metric.subject) }
          : subjectOnly
            ? { kind: 'SUBJECT_AVERAGE', subject: fallbackSubject }
            : { kind: 'GENERAL_AVERAGE' };
      } else if (subjectOnly && !c.metric.subject) {
        nextMetric = { kind: 'PROGRESS', subject: fallbackSubject };
      } else if (c.metric.subject) {
        const subject = pickSubject(c.metric.subject);
        if (subject !== c.metric.subject) {
          nextMetric = { kind: 'PROGRESS', subject };
        }
      }
    } else if (c.metric.kind === 'PASS_RATE') {
      if (!allowPassRate) {
        nextMetric = c.metric.subject
          ? { kind: 'SUBJECT_AVERAGE', subject: pickSubject(c.metric.subject) }
          : subjectOnly
            ? { kind: 'SUBJECT_AVERAGE', subject: fallbackSubject }
            : { kind: 'GENERAL_AVERAGE' };
      } else if (subjectOnly && !c.metric.subject) {
        nextMetric = { kind: 'PASS_RATE', subject: fallbackSubject };
      } else if (c.metric.subject) {
        const subject = pickSubject(c.metric.subject);
        if (subject !== c.metric.subject) {
          nextMetric = { kind: 'PASS_RATE', subject };
        }
      }
    }

    if (nextMetric === c.metric) return c;
    const range = METRIC_BOUND_RANGE[nextMetric.kind];
    const min = clampBound(c.min, range);
    let max = clampBound(c.max, range);
    if (min && max && min.value > max.value) {
      max = { ...max, value: min.value };
    }
    return {
      metric: nextMetric,
      ...(min ? { min } : {}),
      ...(max ? { max } : {}),
    };
  });
}

/**
 * One row per band: [min op] metric [op max]. Empty bound = no limit on that side.
 * The term analysis also offers progress since the previous term and pass rate (D8),
 * and names the general average «معدل الفصل».
 */
export function ConditionEditor({
  analysis,
  target,
  conditions,
  subjects,
  onChange,
}: {
  analysis: string;
  target?: RuleTarget;
  conditions: Condition[];
  subjects: Array<{ code: string; nameAr: string }>;
  onChange: (next: Condition[]) => void;
}) {
  const [modeOverrides, setModeOverrides] = useState<Record<number, CompareMode>>({});
  const [metricFilters, setMetricFilters] = useState<Record<number, MetricFilter>>({});
  const set = (i: number, c: Condition) =>
    onChange(conditions.map((x, j) => (j === i ? c : x)));
  const isTerm = analysis === 'TERM_ANALYSIS';
  const generalAr = isTerm ? 'معدل الفصل' : 'المعدل العام';
  const subjectOnly = target === 'SUBJECT' || target === 'PROFESSOR';
  const allowPassRate = (isTerm || analysis === 'PAST_SCHOOLING') && target !== 'STUDENT';
  const showMetricFilter = isTerm || allowPassRate;
  const options = [
    ...(!subjectOnly ? [{ value: 'GENERAL_AVERAGE', label: generalAr }] : []),
    ...subjects.map((s) => ({ value: `SUBJECT_AVERAGE:${s.code}`, label: s.nameAr })),
    ...(isTerm
      ? [
          ...(!subjectOnly ? [{ value: 'PROGRESS', label: `تطور ${generalAr}` }] : []),
          ...subjects.map((s) => ({ value: `PROGRESS:${s.code}`, label: `تطور ${s.nameAr}` })),
        ]
      : []),
    ...(allowPassRate
      ? [
          ...(!subjectOnly ? [{ value: 'PASS_RATE', label: 'نسبة النجاح' }] : []),
          ...subjects.map((s) => ({ value: `PASS_RATE:${s.code}`, label: `نسبة النجاح في ${s.nameAr}` })),
        ]
      : []),
  ];
  const boundProps = (c: Condition) => {
    const range = METRIC_BOUND_RANGE[c.metric.kind];
    return { min: range.min, max: range.max, step: c.metric.kind === 'PASS_RATE' ? 1 : 0.25 };
  };

  return (
    <div className="space-y-3">
      {conditions.map((c, i) => {
        const mode = modeOverrides[i] ?? compareModeOf(c);
        const activeFilter = showMetricFilter ? (metricFilters[i] ?? 'ALL') : 'ALL';
        const effectiveFilter =
          (activeFilter === 'PASS_RATE' && !allowPassRate) ||
          (activeFilter === 'PROGRESS' && !isTerm)
            ? 'ALL'
            : activeFilter;
        const rowOptions =
          effectiveFilter === 'ALL'
            ? options
            : options.filter((o) => metricFilterOf(metricFrom(o.value).kind) === effectiveFilter);
        const range = METRIC_BOUND_RANGE[c.metric.kind];
        const unitLabel = c.metric.kind === 'PASS_RATE' ? '%' : 'نقطة';
        const defaultMin = Math.min(range.max, Math.max(range.min, 10));
        const defaultMax = Math.min(range.max, Math.max(range.min, 14));

        return (
          <div
            key={i}
            className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2.5 text-xs"
            dir="rtl"
          >
            {/* Row 1: Metric filter + Metric + Comparison mode + Delete */}
            <div className="flex flex-wrap items-center gap-2">
              {showMetricFilter && (
                <select
                  aria-label="نوع المؤشر"
                  value={effectiveFilter}
                  onChange={(e) => {
                    const nextFilter = e.target.value as MetricFilter;
                    setMetricFilters((prev) => ({ ...prev, [i]: nextFilter }));
                    if (nextFilter === 'ALL') return;
                    const matching = options.filter(
                      (o) => metricFilterOf(metricFrom(o.value).kind) === nextFilter,
                    );
                    if (matching.length === 0) return;
                    if (metricFilterOf(c.metric.kind) !== nextFilter) {
                      const currentSubject =
                        'subject' in c.metric ? c.metric.subject : undefined;
                      const preferred = currentSubject
                        ? matching.find((o) => o.value.endsWith(`:${currentSubject}`))
                        : undefined;
                      const nextMetric = metricFrom((preferred ?? matching[0]!).value);
                      const nextRange = METRIC_BOUND_RANGE[nextMetric.kind];
                      const min = clampBound(c.min, nextRange);
                      let max = clampBound(c.max, nextRange);
                      if (min && max && min.value > max.value) {
                        max = { ...max, value: min.value };
                      }
                      set(i, {
                        metric: nextMetric,
                        ...(min ? { min } : {}),
                        ...(max ? { max } : {}),
                      });
                    }
                  }}
                  className={`${INPUT_CLASS} w-36 font-medium`}
                >
                  <option value="ALL">كل المؤشرات</option>
                  <option value="AVERAGE">المعدل / العلامة</option>
                  {isTerm && <option value="PROGRESS">التطور</option>}
                  {allowPassRate && <option value="PASS_RATE">نسبة النجاح</option>}
                </select>
              )}
              <select
                aria-label="المادة"
                value={metricValue(c.metric)}
                onChange={(e) =>
                  set(i, { ...c, metric: metricFrom(e.target.value) })
                }
                className={`${INPUT_CLASS} flex-1 min-w-[180px] font-semibold`}
              >
                {rowOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="نوع المقارنة"
                value={mode}
                onChange={(e) => {
                  const nextMode = e.target.value as CompareMode;
                  setModeOverrides((prev) => ({ ...prev, [i]: nextMode }));
                  if (nextMode === 'between') {
                    set(i, {
                      ...c,
                      min: c.min ?? { value: defaultMin, inclusive: false },
                      max: c.max ?? { value: defaultMax, inclusive: true },
                    });
                  } else if (nextMode === 'gt') {
                    set(i, {
                      ...c,
                      min: c.min ?? { value: defaultMin, inclusive: false },
                      max: undefined,
                    });
                  } else {
                    set(i, {
                      ...c,
                      min: undefined,
                      max: c.max ?? { value: defaultMax, inclusive: true },
                    });
                  }
                }}
                className={`${INPUT_CLASS} w-44`}
              >
                {COMPARE_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                aria-label="حذف الشرط"
                onClick={() => {
                  setModeOverrides({});
                  setMetricFilters({});
                  onChange(conditions.filter((_, j) => j !== i));
                }}
                disabled={conditions.length === 1}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 disabled:opacity-35 disabled:pointer-events-none transition-colors shrink-0"
                title="حذف الشرط"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Row 2: Bounds */}
            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              {mode !== 'lt' && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 flex-1 min-w-[220px]">
                  <span className="text-[11px] font-medium text-slate-500 shrink-0">
                    الحد الأدنى:
                  </span>
                  <select
                    aria-label="نوع الحد الأدنى"
                    value={c.min?.inclusive ? 'le' : 'lt'}
                    disabled={!c.min}
                    onChange={(e) =>
                      c.min &&
                      set(i, {
                        ...c,
                        min: { ...c.min, inclusive: e.target.value === 'le' },
                      })
                    }
                    className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400/30"
                  >
                    {MIN_OPS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    {...boundProps(c)}
                    aria-label="الحد الأدنى"
                    placeholder="الأدنى"
                    value={c.min?.value ?? ''}
                    onChange={(e) => {
                      if (e.target.value === '' && mode === 'between') {
                        setModeOverrides((prev) => ({ ...prev, [i]: 'between' }));
                      }
                      set(i, {
                        ...c,
                        min:
                          e.target.value === ''
                            ? undefined
                            : {
                                value: Number(e.target.value),
                                inclusive: c.min?.inclusive ?? false,
                              },
                      });
                    }}
                    className="h-7 w-20 rounded-md border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-400/30"
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {unitLabel}
                  </span>
                </div>
              )}

              {mode !== 'gt' && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 flex-1 min-w-[220px]">
                  <span className="text-[11px] font-medium text-slate-500 shrink-0">
                    الحد الأقصى:
                  </span>
                  <select
                    aria-label="نوع الحد الأعلى"
                    value={c.max?.inclusive ? 'le' : 'lt'}
                    disabled={!c.max}
                    onChange={(e) =>
                      c.max &&
                      set(i, {
                        ...c,
                        max: { ...c.max, inclusive: e.target.value === 'le' },
                      })
                    }
                    className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400/30"
                  >
                    {MAX_OPS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    {...boundProps(c)}
                    aria-label="الحد الأعلى"
                    placeholder="الأعلى"
                    value={c.max?.value ?? ''}
                    onChange={(e) => {
                      if (e.target.value === '' && mode === 'between') {
                        setModeOverrides((prev) => ({ ...prev, [i]: 'between' }));
                      }
                      set(i, {
                        ...c,
                        max:
                          e.target.value === ''
                            ? undefined
                            : {
                                value: Number(e.target.value),
                                inclusive: c.max?.inclusive ?? true,
                              },
                      });
                    }}
                    className="h-7 w-20 rounded-md border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-400/30"
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {unitLabel}
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={() =>
            onChange([
              ...conditions,
              {
                metric: {
                  kind: 'SUBJECT_AVERAGE',
                  subject: subjects[0]?.code ?? 'MATH',
                },
                min: { value: 10, inclusive: false },
                max: { value: 14, inclusive: true },
              },
            ])
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-400 transition-colors"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          <span>إضافة حد شرطي جديد</span>
        </button>
        <span className="text-[11px] text-slate-400 tabular-nums">
          {conditions.length === 1
            ? 'شرط واحد محدد'
            : `${conditions.length} شروط محددة`}
        </span>
      </div>
    </div>
  );
}
