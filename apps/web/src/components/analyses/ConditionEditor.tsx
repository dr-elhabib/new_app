'use client';

import { Plus, Trash2 } from 'lucide-react';
import { type Condition, METRIC_BOUND_RANGE, type Metric } from '@oriachad/shared';

const OPS = [
  { value: 'lt', label: '<' },
  { value: 'le', label: '≤' },
] as const;

const INPUT_CLASS =
  'h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 disabled:opacity-40 disabled:bg-slate-50 transition-colors';

/** Select value of a metric: `GENERAL_AVERAGE`, `SUBJECT_AVERAGE:MATH`, `PROGRESS`, `PASS_RATE:MATH`… */
const metricValue = (m: Metric) => (m.kind === 'GENERAL_AVERAGE' || !m.subject ? m.kind : `${m.kind}:${m.subject}`);

function metricFrom(value: string): Metric {
  const [kind, subject] = value.split(':') as [Metric['kind'], string | undefined];
  if (kind === 'SUBJECT_AVERAGE') return { kind, subject: subject ?? '' };
  if (kind === 'GENERAL_AVERAGE') return { kind };
  return subject ? { kind, subject } : { kind };
}

/**
 * One row per band: [min op] metric [op max]. Empty bound = no limit on that side.
 * The term analysis also offers progress since the previous term and pass rate (D8),
 * and names the general average «معدل الفصل».
 */
export function ConditionEditor({
  analysis,
  conditions,
  subjects,
  onChange,
}: {
  analysis: string;
  conditions: Condition[];
  subjects: Array<{ code: string; nameAr: string }>;
  onChange: (next: Condition[]) => void;
}) {
  const set = (i: number, c: Condition) =>
    onChange(conditions.map((x, j) => (j === i ? c : x)));
  const isTerm = analysis === 'TERM_ANALYSIS';
  const generalAr = isTerm ? 'معدل الفصل' : 'المعدل العام';
  const options = [
    { value: 'GENERAL_AVERAGE', label: generalAr },
    ...subjects.map((s) => ({ value: `SUBJECT_AVERAGE:${s.code}`, label: s.nameAr })),
    ...(isTerm
      ? [
          { value: 'PROGRESS', label: `تطور ${generalAr}` },
          ...subjects.map((s) => ({ value: `PROGRESS:${s.code}`, label: `تطور ${s.nameAr}` })),
          { value: 'PASS_RATE', label: 'نسبة النجاح' },
          ...subjects.map((s) => ({ value: `PASS_RATE:${s.code}`, label: `نسبة النجاح في ${s.nameAr}` })),
        ]
      : []),
  ];
  const boundProps = (c: Condition) => {
    const range = METRIC_BOUND_RANGE[c.metric.kind];
    return { min: range.min, max: range.max, step: c.metric.kind === 'PASS_RATE' ? 1 : 0.25 };
  };

  return (
    <div className="space-y-2.5">
      {conditions.map((c, i) => (
        <div
          key={i}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-xs"
          dir="rtl"
        >
          <input
            type="number"
            {...boundProps(c)}
            aria-label="الحد الأدنى"
            placeholder="الأدنى"
            value={c.min?.value ?? ''}
            onChange={(e) =>
              set(i, {
                ...c,
                min:
                  e.target.value === ''
                    ? undefined
                    : {
                        value: Number(e.target.value),
                        inclusive: c.min?.inclusive ?? false,
                      },
              })
            }
            className={`${INPUT_CLASS} w-20 tabular-nums`}
          />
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
            className={`${INPUT_CLASS} w-14 text-center`}
          >
            {OPS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select
            aria-label="المادة"
            value={metricValue(c.metric)}
            onChange={(e) => set(i, { ...c, metric: metricFrom(e.target.value) })}
            className={`${INPUT_CLASS} flex-1 min-w-[140px]`}
          >
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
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
            className={`${INPUT_CLASS} w-14 text-center`}
          >
            {OPS.map((o) => (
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
            onChange={(e) =>
              set(i, {
                ...c,
                max:
                  e.target.value === ''
                    ? undefined
                    : {
                        value: Number(e.target.value),
                        inclusive: c.max?.inclusive ?? true,
                      },
              })
            }
            className={`${INPUT_CLASS} w-20 tabular-nums`}
          />
          <span className="text-[11px] text-slate-500 w-8">
            {c.metric.kind === 'PASS_RATE' ? '%' : 'نقطة'}
          </span>
          <button
            type="button"
            aria-label="حذف الشرط"
            onClick={() => onChange(conditions.filter((_, j) => j !== i))}
            disabled={conditions.length === 1}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            title="حذف الشرط"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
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
    </div>
  );
}
