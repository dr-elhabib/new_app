'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Info, Plus, Search, Trash2 } from 'lucide-react';
import {
  allowedMetricsForRule,
  ANALYSIS_RULE_META,
  type Condition,
  maxWishRankForRule,
  METRIC_BOUND_RANGE,
  type Metric,
  type MetricKind,
  type RuleTarget,
} from '@oriachad/shared';

const MIN_OPS = [
  { value: 'lt', label: 'أكبر من' },
  { value: 'le', label: 'أكبر أو يساوي' },
] as const;

const MAX_OPS = [
  { value: 'le', label: 'إلى (شامل)' },
  { value: 'lt', label: 'أقل من' },
] as const;

type CompareMode = 'between' | 'gt' | 'ge' | 'lt' | 'le' | 'eq';

const COMPARE_MODES: Array<{ value: CompareMode; label: string }> = [
  { value: 'eq', label: 'يساوي (=)' },
  { value: 'le', label: 'أقل من أو يساوي (≤)' },
  { value: 'lt', label: 'أقل من (<)' },
  { value: 'ge', label: 'أكبر أو يساوي (≥)' },
  { value: 'gt', label: 'أكبر من (>)' },
  { value: 'between', label: 'محصور بين (نطاق)' },
];

const compareModeOf = (c: Condition): CompareMode => {
  if (
    c.min &&
    c.max &&
    c.min.inclusive &&
    c.max.inclusive &&
    c.min.value === c.max.value
  ) {
    return 'eq';
  }
  if (c.min && c.max) return 'between';
  if (c.min) return c.min.inclusive ? 'ge' : 'gt';
  if (c.max) return c.max.inclusive ? 'le' : 'lt';
  return 'le';
};

const INPUT_CLASS =
  'h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 disabled:opacity-40 disabled:bg-slate-50 transition-colors';

const BOOLEAN_PROGRESSIVE_METRICS = new Set<MetricKind>([
  'PROPOSAL_CHANGED',
  'STATUS_DOWNGRADE',
  'WAITING',
  'PERSISTENT_MISSING',
  'EXPECTED_REPEAT',
  'EXPECTED_LEAVE',
]);

const ORG_METRICS = new Set<MetricKind>([
  'PROMOTION_GAP',
  'EXPECTED_REPEAT',
  'EXPECTED_LEAVE',
  'REPEAT_COUNT',
  'AGE_MARGIN',
  'PROMOTION_RATE',
  'REPEAT_RATE',
  'LEAVE_RATE',
  'UNCLASSIFIED_RATE',
  'GROUP_SHORTFALL',
  'SEATLESS_STUDENTS',
  'AVERAGE_GROUP_SIZE',
  'HEADCOUNT_CHANGE',
]);

const WISH_RANK_PROGRESSIVE_METRICS = new Set<MetricKind>([
  'WISH_PROFILE_DELTA',
  'WISH_COMPATIBILITY',
]);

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
  if (
    kind === 'WISH_PROFILE' ||
    kind === 'WISH_PROFILE_RANK' ||
    kind === 'WISH_SATISFIED_RATE' ||
    kind === 'WISH_PROFILE_DELTA' ||
    kind === 'WISH_COMPATIBILITY'
  ) {
    const wish = Number(param);
    return { kind, wish: Number.isInteger(wish) && wish >= 1 ? wish : 1 };
  }
  if (
    kind === 'GRANTED_WISH' ||
    kind === 'PROPOSAL_CHANGED' ||
    kind === 'STATUS_DOWNGRADE' ||
    kind === 'WAITING' ||
    kind === 'UNTAPPED_PROFILE_GAP' ||
    kind === 'PERSISTENT_MISSING' ||
    kind === 'WISH_CHANGES' ||
    kind === 'PROPOSAL_CHANGE_RATE' ||
    ORG_METRICS.has(kind)
  ) {
    return { kind } as Metric;
  }
  return { kind: 'GENERAL_AVERAGE' };
}

type MetricFilter = 'ALL' | 'AVERAGE' | 'PROGRESS' | 'PASS_RATE' | 'WISH' | 'ORGANIZATION';

const CATEGORY_LABEL: Record<Exclude<MetricFilter, 'ALL'>, string> = {
  AVERAGE: 'المعدل / العلامة',
  PROGRESS: 'التطور',
  PASS_RATE: 'نسبة النجاح',
  WISH: 'الملمح والرغبات',
  ORGANIZATION: 'التنظيم التربوي',
};

const unitLabelOf = (kind: Metric['kind']): string =>
  kind === 'PASS_RATE' ||
  kind === 'WISH_SATISFIED_RATE' ||
  kind === 'PROPOSAL_CHANGE_RATE' ||
  kind === 'PROMOTION_RATE' ||
  kind === 'REPEAT_RATE' ||
  kind === 'LEAVE_RATE' ||
  kind === 'UNCLASSIFIED_RATE' ||
  kind === 'HEADCOUNT_CHANGE'
    ? '%'
    : kind === 'WISH_PROFILE_RANK' || kind === 'GRANTED_WISH'
      ? 'رتبة'
      : kind === 'WISH_COMPATIBILITY'
        ? 'توافق'
        : kind === 'WISH_CHANGES'
          ? 'تغيير'
          : kind === 'GROUP_SHORTFALL'
            ? 'فوج'
            : kind === 'SEATLESS_STUDENTS' || kind === 'AVERAGE_GROUP_SIZE'
              ? 'تلميذ'
              : kind === 'AGE_MARGIN'
                ? 'سنة'
                : kind === 'REPEAT_COUNT'
                  ? 'إعادة'
                  : kind === 'EXPECTED_REPEAT' || kind === 'EXPECTED_LEAVE'
                    ? ''
                    : 'نقطة';

const DEFAULT_BOUNDS_BY_KIND: Record<
  MetricKind,
  { min: number; max: number; eq: number }
> = {
  SUBJECT_AVERAGE: { min: 10, max: 14, eq: 10 },
  GENERAL_AVERAGE: { min: 10, max: 14, eq: 10 },
  WISH_PROFILE: { min: 10, max: 14, eq: 10 },
  PROGRESS: { min: -2, max: 2, eq: 0 },
  PASS_RATE: { min: 50, max: 75, eq: 50 },
  WISH_SATISFIED_RATE: { min: 50, max: 75, eq: 50 },
  WISH_PROFILE_RANK: { min: 1, max: 2, eq: 1 },
  GRANTED_WISH: { min: 0, max: 1, eq: 0 },
  PROPOSAL_CHANGED: { min: 1, max: 1, eq: 1 },
  WISH_PROFILE_DELTA: { min: -2, max: -1, eq: 0 },
  WISH_COMPATIBILITY: { min: 0, max: 1, eq: 1 },
  STATUS_DOWNGRADE: { min: 1, max: 1, eq: 1 },
  WAITING: { min: 1, max: 1, eq: 1 },
  UNTAPPED_PROFILE_GAP: { min: 2, max: 5, eq: 2 },
  PERSISTENT_MISSING: { min: 1, max: 1, eq: 1 },
  WISH_CHANGES: { min: 1, max: 3, eq: 1 },
  PROPOSAL_CHANGE_RATE: { min: 25, max: 50, eq: 25 },
  PROMOTION_GAP: { min: -1, max: 0, eq: 0 },
  EXPECTED_REPEAT: { min: 1, max: 1, eq: 1 },
  EXPECTED_LEAVE: { min: 1, max: 1, eq: 1 },
  REPEAT_COUNT: { min: 1, max: 3, eq: 1 },
  AGE_MARGIN: { min: 0, max: 1, eq: 0 },
  PROMOTION_RATE: { min: 50, max: 80, eq: 50 },
  REPEAT_RATE: { min: 20, max: 40, eq: 30 },
  LEAVE_RATE: { min: 5, max: 20, eq: 10 },
  UNCLASSIFIED_RATE: { min: 5, max: 20, eq: 10 },
  GROUP_SHORTFALL: { min: 1, max: 5, eq: 1 },
  SEATLESS_STUDENTS: { min: 1, max: 40, eq: 10 },
  AVERAGE_GROUP_SIZE: { min: 35, max: 45, eq: 40 },
  HEADCOUNT_CHANGE: { min: -20, max: 20, eq: 10 },
};

function clampBound(
  b: Condition['min'],
  range: { min: number; max: number },
): Condition['min'] {
  if (!b) return undefined;
  return { ...b, value: Math.min(range.max, Math.max(range.min, b.value)) };
}

function adaptConditionMetric(c: Condition, nextMetric: Metric): Condition {
  if (nextMetric.kind === c.metric.kind) {
    return { ...c, metric: nextMetric };
  }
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
  maxWish?: number,
): Condition[] {
  const isTerm = analysis === 'TERM_ANALYSIS';
  const isStreamFit = analysis === 'STREAM_FIT';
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
    } else if (
      c.metric.kind === 'WISH_PROFILE' ||
      c.metric.kind === 'WISH_PROFILE_RANK' ||
      c.metric.kind === 'GRANTED_WISH'
    ) {
      const allowed = new Set(allowedMetricsForRule(analysis, target ?? 'STUDENT'));
      if (!allowed.has(c.metric.kind)) {
        nextMetric = { kind: 'GENERAL_AVERAGE' };
      } else if (
        maxWish &&
        c.metric.kind !== 'GRANTED_WISH' &&
        c.metric.wish > maxWish
      ) {
        nextMetric = { kind: c.metric.kind, wish: maxWish };
      }
    } else if (c.metric.kind === 'WISH_SATISFIED_RATE') {
      if ((!isStreamFit && analysis !== 'PROGRESSIVE_ORIENTATION') || target === 'STUDENT') {
        nextMetric = { kind: 'GENERAL_AVERAGE' };
      } else if (maxWish && c.metric.wish > maxWish) {
        nextMetric = { kind: 'WISH_SATISFIED_RATE', wish: maxWish };
      }
    } else if (
      BOOLEAN_PROGRESSIVE_METRICS.has(c.metric.kind) ||
      WISH_RANK_PROGRESSIVE_METRICS.has(c.metric.kind) ||
      c.metric.kind === 'UNTAPPED_PROFILE_GAP' ||
      c.metric.kind === 'WISH_CHANGES' ||
      c.metric.kind === 'PROPOSAL_CHANGE_RATE' ||
      ORG_METRICS.has(c.metric.kind)
    ) {
      const allowed = new Set(allowedMetricsForRule(analysis, target ?? 'STUDENT'));
      if (!allowed.has(c.metric.kind)) {
        nextMetric = { kind: 'GENERAL_AVERAGE' };
      } else if (
        maxWish &&
        (c.metric.kind === 'WISH_PROFILE_DELTA' || c.metric.kind === 'WISH_COMPATIBILITY') &&
        c.metric.wish > maxWish
      ) {
        nextMetric = { kind: c.metric.kind, wish: maxWish };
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

interface MetricOption {
  value: string;
  label: string;
  category: Exclude<MetricFilter, 'ALL'>;
  unit: string;
}

function MetricPicker({
  value,
  options,
  categories,
  onSelect,
}: {
  value: string;
  options: MetricOption[];
  categories: Array<{ key: MetricFilter; label: string }>;
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<MetricFilter>('ALL');
  const [menuStyle, setMenuStyle] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const dialogRect = el.closest('[role="dialog"]')?.getBoundingClientRect();
      const width = Math.max(rect.width, 280);
      const openUpward =
        typeof window !== 'undefined' &&
        window.innerHeight - rect.bottom < 320 &&
        rect.top > 320;
      if (dialogRect) {
        setMenuStyle({
          left: rect.left - dialogRect.left,
          width,
          ...(openUpward
            ? { bottom: dialogRect.bottom - rect.top + 6 }
            : { top: rect.bottom - dialogRect.top + 6 }),
        });
      } else {
        setMenuStyle({
          left: rect.left,
          width,
          ...(openUpward
            ? { bottom: window.innerHeight - rect.top + 6 }
            : { top: rect.bottom + 6 }),
        });
      }
    };
    updatePosition();
    const onMouseDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open]);

  const current = options.find((o) => o.value === value) ?? options[0];
  const effectiveCategory =
    activeCategory === 'ALL' ||
    categories.some((c) => c.key === activeCategory)
      ? activeCategory
      : 'ALL';

  const trimmed = query.trim().toLowerCase();
  const filtered = options.filter((o) => {
    if (effectiveCategory !== 'ALL' && o.category !== effectiveCategory) {
      return false;
    }
    if (trimmed && !o.label.toLowerCase().includes(trimmed)) {
      return false;
    }
    return true;
  });

  return (
    <div ref={containerRef} className="relative flex-1 min-w-[190px]">
      <button
        type="button"
        aria-label="المادة"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-400/30 transition-colors"
      >
        <span className="truncate">{current?.label ?? 'اختر المؤشر'}</span>
        <span className="flex items-center gap-1.5 shrink-0">
          {current && (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
              {CATEGORY_LABEL[current.category]}
            </span>
          )}
          <ChevronDown
            className={`size-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="قائمة المؤشرات"
          style={menuStyle ?? undefined}
          className="fixed z-[100] min-w-[270px] rounded-xl border border-slate-200 bg-white p-2 shadow-xl space-y-2"
        >
          <div className="relative">
            <Search
              className="absolute start-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن مؤشر أو مادة..."
              aria-label="ابحث عن مؤشر أو مادة"
              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50/70 ps-8 pe-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-400/30"
              autoFocus
            />
          </div>

          {categories.length > 2 && (
            <div className="flex flex-wrap gap-1">
              {categories.map((cat) => {
                const active = effectiveCategory === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setActiveCategory(cat.key)}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#1e3a5f] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100/80">
            {filtered.length === 0 ? (
              <p className="py-4 text-center text-[11px] text-slate-400">
                لا توجد نتائج مطابقة
              </p>
            ) : (
              filtered.map((opt) => {
                const selected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onSelect(opt.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-start transition-colors ${
                      selected
                        ? 'bg-sky-50/80 text-slate-900'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="block truncate text-xs font-semibold">
                        {opt.label}
                      </span>
                      <span className="block text-[10px] text-slate-400">
                        {CATEGORY_LABEL[opt.category]}
                      </span>
                    </div>
                    <span className="flex items-center gap-1.5 shrink-0">
                      <span className="rounded border border-slate-200/80 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                        {opt.unit}
                      </span>
                      {selected && (
                        <Check className="size-3.5 text-[#1e3a5f]" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * One row per band: searchable metric picker, comparison mode, and bound value(s).
 */
export function ConditionEditor({
  analysis,
  target,
  schoolType,
  levelCodes,
  conditions,
  subjects,
  onChange,
}: {
  analysis: string;
  target?: RuleTarget;
  schoolType?: 'ALL' | 'PRIMARY' | 'MIDDLE' | 'SECONDARY';
  levelCodes?: readonly string[];
  conditions: Condition[];
  subjects: Array<{ code: string; nameAr: string }>;
  onChange: (next: Condition[]) => void;
}) {
  const [modeOverrides, setModeOverrides] = useState<Record<number, CompareMode>>({});
  const set = (i: number, c: Condition) =>
    onChange(conditions.map((x, j) => (j === i ? c : x)));
  const isTerm = analysis === 'TERM_ANALYSIS';
  const isStreamFit = analysis === 'STREAM_FIT';
  const isProgressive = analysis === 'PROGRESSIVE_ORIENTATION';
  const generalAr = isTerm ? 'معدل الفصل' : 'المعدل العام';
  const subjectOnly = target === 'SUBJECT' || target === 'PROFESSOR';
  const meta = ANALYSIS_RULE_META[analysis];
  const allowedKinds = new Set(
    target
      ? allowedMetricsForRule(analysis, target)
      : meta
        ? [...meta.studentMetrics, ...meta.groupMetrics]
        : ['GENERAL_AVERAGE', 'SUBJECT_AVERAGE'],
  );
  const allowProgress = allowedKinds.has('PROGRESS');
  const allowPassRate = allowedKinds.has('PASS_RATE');
  const allowWish =
    allowedKinds.has('WISH_PROFILE') ||
    allowedKinds.has('WISH_SATISFIED_RATE') ||
    allowedKinds.has('WISH_PROFILE_DELTA');
  const allowOrganization = [...ORG_METRICS].some((k) => allowedKinds.has(k));
  const maxWish = maxWishRankForRule(schoolType ?? 'ALL', levelCodes);
  const wishRanks = Array.from({ length: maxWish }, (_, idx) => idx + 1);

  const options: MetricOption[] = [
    ...(!subjectOnly
      ? [
          {
            value: 'GENERAL_AVERAGE',
            label: generalAr,
            category: 'AVERAGE' as const,
            unit: 'نقطة',
          },
        ]
      : []),
    ...(allowedKinds.has('SUBJECT_AVERAGE')
      ? subjects.map((s) => ({
          value: `SUBJECT_AVERAGE:${s.code}`,
          label: s.nameAr,
          category: 'AVERAGE' as const,
          unit: 'نقطة',
        }))
      : []),
    ...(allowProgress
      ? [
          ...(!subjectOnly
            ? [
                {
                  value: 'PROGRESS',
                  label: `تطور ${generalAr}`,
                  category: 'PROGRESS' as const,
                  unit: 'نقطة',
                },
              ]
            : []),
          ...subjects.map((s) => ({
            value: `PROGRESS:${s.code}`,
            label: `تطور ${s.nameAr}`,
            category: 'PROGRESS' as const,
            unit: 'نقطة',
          })),
        ]
      : []),
    ...(allowPassRate
      ? [
          ...(!subjectOnly
            ? [
                {
                  value: 'PASS_RATE',
                  label: 'نسبة النجاح',
                  category: 'PASS_RATE' as const,
                  unit: '%',
                },
              ]
            : []),
          ...subjects.map((s) => ({
            value: `PASS_RATE:${s.code}`,
            label: `نسبة النجاح في ${s.nameAr}`,
            category: 'PASS_RATE' as const,
            unit: '%',
          })),
        ]
      : []),
    ...((isStreamFit || isProgressive) && allowedKinds.has('WISH_PROFILE') && !subjectOnly
      ? wishRanks.map((r) => ({
          value: `WISH_PROFILE:${r}`,
          label: `معدل ملمح الرغبة ${r}`,
          category: 'WISH' as const,
          unit: 'نقطة',
        }))
      : []),
    ...(isStreamFit && allowedKinds.has('WISH_PROFILE_RANK') && !subjectOnly
      ? wishRanks.map((r) => ({
          value: `WISH_PROFILE_RANK:${r}`,
          label: `رتبة ملمح الرغبة ${r}`,
          category: 'WISH' as const,
          unit: 'رتبة',
        }))
      : []),
    ...((isStreamFit || isProgressive) && allowedKinds.has('GRANTED_WISH') && !subjectOnly
      ? [
          {
            value: 'GRANTED_WISH',
            label: 'الرغبة الممنوحة',
            category: 'WISH' as const,
            unit: 'رتبة',
          },
        ]
      : []),
    ...((isStreamFit || isProgressive) && allowedKinds.has('WISH_SATISFIED_RATE') && !subjectOnly
      ? wishRanks.map((r) => ({
          value: `WISH_SATISFIED_RATE:${r}`,
          label: `نسبة استيفاء الرغبة ${r} (%)`,
          category: 'WISH' as const,
          unit: '%',
        }))
      : []),
    ...(isProgressive
      ? [
          ...(allowedKinds.has('PROPOSAL_CHANGED')
            ? [{ value: 'PROPOSAL_CHANGED', label: 'تغيّر الاقتراح', category: 'WISH' as const, unit: '' }]
            : []),
          ...(allowedKinds.has('WISH_PROFILE_DELTA')
            ? [{ value: 'WISH_PROFILE_DELTA', label: 'تطور ملمح الرغبة', category: 'WISH' as const, unit: 'نقطة' }]
            : []),
          ...(allowedKinds.has('WISH_COMPATIBILITY')
            ? [{ value: 'WISH_COMPATIBILITY', label: 'توافق الرغبة', category: 'WISH' as const, unit: 'توافق' }]
            : []),
          ...(allowedKinds.has('STATUS_DOWNGRADE')
            ? [{ value: 'STATUS_DOWNGRADE', label: 'الانتقال إلى إعادة أو مغادرة متوقعة', category: 'WISH' as const, unit: '' }]
            : []),
          ...(allowedKinds.has('WAITING')
            ? [{ value: 'WAITING', label: 'في الانتظار', category: 'WISH' as const, unit: '' }]
            : []),
          ...(allowedKinds.has('UNTAPPED_PROFILE_GAP')
            ? [{ value: 'UNTAPPED_PROFILE_GAP', label: 'فارق القدرة غير المستغلة', category: 'WISH' as const, unit: 'نقطة' }]
            : []),
          ...(allowedKinds.has('PERSISTENT_MISSING')
            ? [{ value: 'PERSISTENT_MISSING', label: 'نقص مستمر في البيانات أو الرغبات', category: 'WISH' as const, unit: '' }]
            : []),
          ...(allowedKinds.has('WISH_CHANGES')
            ? [{ value: 'WISH_CHANGES', label: 'عدد تغييرات الرغبات', category: 'WISH' as const, unit: 'تغيير' }]
            : []),
          ...(allowedKinds.has('PROPOSAL_CHANGE_RATE')
            ? [{ value: 'PROPOSAL_CHANGE_RATE', label: 'نسبة تغيّر الاقتراح', category: 'WISH' as const, unit: '%' }]
            : []),
        ]
      : []),
    ...(allowOrganization
      ? [
          ...(allowedKinds.has('PROMOTION_GAP')
            ? [{ value: 'PROMOTION_GAP', label: 'الفارق عن معدل الانتقال', category: 'ORGANIZATION' as const, unit: 'نقطة' }]
            : []),
          ...(allowedKinds.has('EXPECTED_REPEAT')
            ? [{ value: 'EXPECTED_REPEAT', label: 'إعادة متوقعة', category: 'ORGANIZATION' as const, unit: '' }]
            : []),
          ...(allowedKinds.has('EXPECTED_LEAVE')
            ? [{ value: 'EXPECTED_LEAVE', label: 'مغادرة متوقعة', category: 'ORGANIZATION' as const, unit: '' }]
            : []),
          ...(allowedKinds.has('REPEAT_COUNT')
            ? [{ value: 'REPEAT_COUNT', label: 'عدد الإعادات السابقة', category: 'ORGANIZATION' as const, unit: 'إعادة' }]
            : []),
          ...(allowedKinds.has('AGE_MARGIN')
            ? [{ value: 'AGE_MARGIN', label: 'السنوات المتبقية قبل سن الإعادة', category: 'ORGANIZATION' as const, unit: 'سنة' }]
            : []),
          ...(allowedKinds.has('PROMOTION_RATE')
            ? [{ value: 'PROMOTION_RATE', label: 'نسبة النجاح المتوقعة', category: 'ORGANIZATION' as const, unit: '%' }]
            : []),
          ...(allowedKinds.has('REPEAT_RATE')
            ? [{ value: 'REPEAT_RATE', label: 'نسبة الإعادة المتوقعة', category: 'ORGANIZATION' as const, unit: '%' }]
            : []),
          ...(allowedKinds.has('LEAVE_RATE')
            ? [{ value: 'LEAVE_RATE', label: 'نسبة المغادرة المتوقعة', category: 'ORGANIZATION' as const, unit: '%' }]
            : []),
          ...(allowedKinds.has('UNCLASSIFIED_RATE')
            ? [{ value: 'UNCLASSIFIED_RATE', label: 'نسبة غير المصنّفين', category: 'ORGANIZATION' as const, unit: '%' }]
            : []),
          ...(allowedKinds.has('GROUP_SHORTFALL')
            ? [{ value: 'GROUP_SHORTFALL', label: 'الأفواج الناقصة', category: 'ORGANIZATION' as const, unit: 'فوج' }]
            : []),
          ...(allowedKinds.has('SEATLESS_STUDENTS')
            ? [{ value: 'SEATLESS_STUDENTS', label: 'التلاميذ دون مقعد', category: 'ORGANIZATION' as const, unit: 'تلميذ' }]
            : []),
          ...(allowedKinds.has('AVERAGE_GROUP_SIZE')
            ? [{ value: 'AVERAGE_GROUP_SIZE', label: 'متوسط الفوج بعد الفتح', category: 'ORGANIZATION' as const, unit: 'تلميذ' }]
            : []),
          ...(allowedKinds.has('HEADCOUNT_CHANGE')
            ? [{ value: 'HEADCOUNT_CHANGE', label: 'نسبة تغيّر التعداد', category: 'ORGANIZATION' as const, unit: '%' }]
            : []),
        ]
      : []),
  ];

  const categories: Array<{ key: MetricFilter; label: string }> = [
    { key: 'ALL', label: 'الكل' },
    { key: 'AVERAGE', label: CATEGORY_LABEL.AVERAGE },
    ...(allowProgress ? [{ key: 'PROGRESS' as const, label: CATEGORY_LABEL.PROGRESS }] : []),
    ...(allowPassRate ? [{ key: 'PASS_RATE' as const, label: CATEGORY_LABEL.PASS_RATE }] : []),
    ...(allowWish ? [{ key: 'WISH' as const, label: CATEGORY_LABEL.WISH }] : []),
    ...(allowOrganization ? [{ key: 'ORGANIZATION' as const, label: CATEGORY_LABEL.ORGANIZATION }] : []),
  ];

  const boundProps = (c: Condition) => {
    const range = METRIC_BOUND_RANGE[c.metric.kind];
    const integerStep =
      c.metric.kind === 'PASS_RATE' ||
      c.metric.kind === 'WISH_PROFILE_RANK' ||
      c.metric.kind === 'GRANTED_WISH' ||
      c.metric.kind === 'WISH_SATISFIED_RATE' ||
      c.metric.kind === 'EXPECTED_REPEAT' ||
      c.metric.kind === 'EXPECTED_LEAVE' ||
      c.metric.kind === 'REPEAT_COUNT' ||
      c.metric.kind === 'AGE_MARGIN' ||
      c.metric.kind === 'PROMOTION_RATE' ||
      c.metric.kind === 'REPEAT_RATE' ||
      c.metric.kind === 'LEAVE_RATE' ||
      c.metric.kind === 'UNCLASSIFIED_RATE' ||
      c.metric.kind === 'GROUP_SHORTFALL' ||
      c.metric.kind === 'SEATLESS_STUDENTS' ||
      c.metric.kind === 'HEADCOUNT_CHANGE';
    return { min: range.min, max: range.max, step: integerStep ? 1 : 0.25 };
  };

  return (
    <div className="space-y-3">
      {conditions.map((c, i) => {
        const mode = modeOverrides[i] ?? compareModeOf(c);
        const range = METRIC_BOUND_RANGE[c.metric.kind];
        const unitLabel = unitLabelOf(c.metric.kind);
        const metricHint =
          c.metric.kind === 'GRANTED_WISH'
            ? '0 = غير موجه، 1 = الرغبة الأولى، 2 = الرغبة الثانية...'
            : c.metric.kind === 'PROGRESS'
              ? 'القيمة الموجبة تعني تحسناً والسالبة تراجعاً مقارنة بالفصل السابق'
              : c.metric.kind === 'WISH_PROFILE_RANK'
                ? '1 = أعلى ملمح للتلميذ، 2 = ثاني ملمح...'
                : null;
        const defaults = DEFAULT_BOUNDS_BY_KIND[c.metric.kind];
        const singleValue =
          mode === 'gt' || mode === 'ge'
            ? (c.min?.value ?? '')
            : mode === 'lt' || mode === 'le'
              ? (c.max?.value ?? '')
              : (c.min?.value ?? '');

        return (
          <div
            key={i}
            className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 text-xs shadow-2xs"
            dir="rtl"
          >
            {/* Primary Row: Searchable Metric + Compare Mode + Single Value (or Delete) */}
            <div className="flex flex-wrap items-center gap-2">
              <MetricPicker
                value={metricValue(c.metric)}
                options={options}
                categories={categories}
                onSelect={(val) =>
                  set(i, adaptConditionMetric(c, metricFrom(val)))
                }
              />

              {(c.metric.kind === 'WISH_PROFILE_DELTA' ||
                c.metric.kind === 'WISH_COMPATIBILITY') && (
                <select
                  aria-label="رقم الرغبة"
                  value={c.metric.wish}
                  onChange={(e) =>
                    set(i, {
                      ...c,
                      metric: {
                        kind: c.metric.kind as 'WISH_PROFILE_DELTA' | 'WISH_COMPATIBILITY',
                        wish: Number(e.target.value),
                      },
                    })
                  }
                  className={`${INPUT_CLASS} w-28`}
                >
                  {wishRanks.map((r) => (
                    <option key={r} value={r}>
                      {`الرغبة ${r}`}
                    </option>
                  ))}
                </select>
              )}

              {c.metric.kind === 'WISH_COMPATIBILITY' ? (
                <select
                  aria-label="مستوى التوافق"
                  value={
                    c.min?.value === 2 && c.max?.value === 2
                      ? 'FULL'
                      : c.min?.value === 1 && c.max?.value === 1
                        ? 'PARTIAL'
                        : c.min?.value === 0 && c.max?.value === 0
                          ? 'NONE'
                          : 'NOT_FULL'
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'FULL') {
                      set(i, { ...c, min: { value: 2, inclusive: true }, max: { value: 2, inclusive: true } });
                    } else if (v === 'PARTIAL') {
                      set(i, { ...c, min: { value: 1, inclusive: true }, max: { value: 1, inclusive: true } });
                    } else if (v === 'NONE') {
                      set(i, { ...c, min: { value: 0, inclusive: true }, max: { value: 0, inclusive: true } });
                    } else {
                      set(i, { ...c, min: undefined, max: { value: 1, inclusive: true } });
                    }
                  }}
                  className={`${INPUT_CLASS} w-44`}
                >
                  <option value="FULL">توافق كلي</option>
                  <option value="PARTIAL">توافق جزئي</option>
                  <option value="NONE">لا يوجد توافق</option>
                  <option value="NOT_FULL">غير كلي (جزئي أو لا يوجد)</option>
                </select>
              ) : BOOLEAN_PROGRESSIVE_METRICS.has(c.metric.kind) ? (
                <button
                  type="button"
                  onClick={() =>
                    set(i, {
                      ...c,
                      min: { value: 1, inclusive: true },
                      max: undefined,
                    })
                  }
                  className="h-9 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700"
                >
                  نعم
                </button>
              ) : (
                <>
                  <select
                    aria-label="نوع المقارنة"
                value={mode}
                onChange={(e) => {
                  const nextMode = e.target.value as CompareMode;
                  setModeOverrides((prev) => ({ ...prev, [i]: nextMode }));
                  const existingVal = Math.min(
                    range.max,
                    Math.max(
                      range.min,
                      c.min?.value ?? c.max?.value ?? defaults.eq,
                    ),
                  );
                  if (nextMode === 'eq') {
                    set(i, {
                      ...c,
                      min: { value: existingVal, inclusive: true },
                      max: { value: existingVal, inclusive: true },
                    });
                  } else if (nextMode === 'gt' || nextMode === 'ge') {
                    set(i, {
                      ...c,
                      min: {
                        value: c.min?.value ?? existingVal,
                        inclusive: nextMode === 'ge',
                      },
                      max: undefined,
                    });
                  } else if (nextMode === 'lt' || nextMode === 'le') {
                    set(i, {
                      ...c,
                      min: undefined,
                      max: {
                        value: c.max?.value ?? existingVal,
                        inclusive: nextMode === 'le',
                      },
                    });
                  } else {
                    set(i, {
                      ...c,
                      min: c.min ?? { value: defaults.min, inclusive: false },
                      max: c.max ?? { value: defaults.max, inclusive: true },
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

              {mode !== 'between' && (
                <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 h-9">
                  <input
                    type="number"
                    {...boundProps(c)}
                    aria-label={
                      mode === 'eq'
                        ? 'القيمة'
                        : mode === 'gt' || mode === 'ge'
                          ? 'الحد الأدنى'
                          : 'الحد الأعلى'
                    }
                    placeholder="القيمة"
                    value={singleValue}
                    onChange={(e) => {
                      if (e.target.value === '') {
                        setModeOverrides((prev) => ({ ...prev, [i]: mode }));
                        set(i, { ...c, min: undefined, max: undefined });
                        return;
                      }
                      const val = Number(e.target.value);
                      if (mode === 'eq') {
                        set(i, {
                          ...c,
                          min: { value: val, inclusive: true },
                          max: { value: val, inclusive: true },
                        });
                      } else if (mode === 'gt' || mode === 'ge') {
                        set(i, {
                          ...c,
                          min: { value: val, inclusive: mode === 'ge' },
                          max: undefined,
                        });
                      } else {
                        set(i, {
                          ...c,
                          min: undefined,
                          max: { value: val, inclusive: mode === 'le' },
                        });
                      }
                    }}
                    className="h-7 w-16 bg-transparent text-center text-xs font-bold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-400/30"
                  />
                  <span className="text-[11px] font-medium text-slate-400 shrink-0">
                    {unitLabel}
                  </span>
                </div>
              )}
                </>
              )}

              <button
                type="button"
                aria-label="حذف الشرط"
                onClick={() => {
                  setModeOverrides({});
                  onChange(conditions.filter((_, j) => j !== i));
                }}
                disabled={conditions.length === 1}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 disabled:opacity-35 disabled:pointer-events-none transition-colors shrink-0"
                title="حذف الشرط"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Range Bounds Row (only for "between" mode) */}
            {!BOOLEAN_PROGRESSIVE_METRICS.has(c.metric.kind) && mode === 'between' && (
              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/50 px-2.5 py-1.5 flex-1 min-w-[210px]">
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
                    className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400/30"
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
                      if (e.target.value === '') {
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
                    className="h-7 w-16 rounded-md border border-slate-200 bg-white px-2 text-center text-xs font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-400/30"
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {unitLabel}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/50 px-2.5 py-1.5 flex-1 min-w-[210px]">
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
                    className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400/30"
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
                    className="h-7 w-16 rounded-md border border-slate-200 bg-white px-2 text-center text-xs font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-400/30"
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {unitLabel}
                  </span>
                </div>
              </div>
            )}

            {metricHint && (
              <p className="flex items-center gap-1.5 text-[11px] text-slate-400 ps-0.5">
                <Info className="size-3 shrink-0" aria-hidden="true" />
                <span>{metricHint}</span>
              </p>
            )}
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
                metric:
                  subjects.length > 0
                    ? { kind: 'SUBJECT_AVERAGE', subject: subjects[0]!.code }
                    : subjectOnly
                      ? { kind: 'SUBJECT_AVERAGE', subject: 'MATH' }
                      : { kind: 'GENERAL_AVERAGE' },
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
