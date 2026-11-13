'use client';

import type { Condition } from '@oriachad/shared';

const OPS = [
  { value: 'lt', label: '<' },
  { value: 'le', label: '≤' },
] as const;

/** One row per band: [min op] metric [op max]. Empty bound = no limit on that side. */
export function ConditionEditor({
  conditions,
  subjects,
  onChange,
}: {
  conditions: Condition[];
  subjects: Array<{ code: string; nameAr: string }>;
  onChange: (next: Condition[]) => void;
}) {
  const set = (i: number, c: Condition) => onChange(conditions.map((x, j) => (j === i ? c : x)));
  const metricValue = (c: Condition) => (c.metric.kind === 'GENERAL_AVERAGE' ? '__GENERAL__' : c.metric.subject);

  return (
    <div className="space-y-2">
      {conditions.map((c, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 text-sm" dir="rtl">
          <input
            type="number"
            min={0}
            max={20}
            step={0.25}
            aria-label="الحد الأدنى"
            value={c.min?.value ?? ''}
            onChange={(e) =>
              set(i, {
                ...c,
                min: e.target.value === '' ? undefined : { value: Number(e.target.value), inclusive: c.min?.inclusive ?? false },
              })
            }
            className="w-20 border rounded p-1.5 bg-background"
          />
          <select
            aria-label="نوع الحد الأدنى"
            value={c.min?.inclusive ? 'le' : 'lt'}
            disabled={!c.min}
            onChange={(e) => c.min && set(i, { ...c, min: { ...c.min, inclusive: e.target.value === 'le' } })}
            className="border rounded p-1.5 bg-background"
          >
            {OPS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <select
            aria-label="المادة"
            value={metricValue(c)}
            onChange={(e) =>
              set(i, {
                ...c,
                metric: e.target.value === '__GENERAL__' ? { kind: 'GENERAL_AVERAGE' } : { kind: 'SUBJECT_AVERAGE', subject: e.target.value },
              })
            }
            className="border rounded p-1.5 bg-background"
          >
            <option value="__GENERAL__">المعدل العام</option>
            {subjects.map((s) => (
              <option key={s.code} value={s.code}>{s.nameAr}</option>
            ))}
          </select>
          <select
            aria-label="نوع الحد الأعلى"
            value={c.max?.inclusive ? 'le' : 'lt'}
            disabled={!c.max}
            onChange={(e) => c.max && set(i, { ...c, max: { ...c.max, inclusive: e.target.value === 'le' } })}
            className="border rounded p-1.5 bg-background"
          >
            {OPS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            max={20}
            step={0.25}
            aria-label="الحد الأعلى"
            value={c.max?.value ?? ''}
            onChange={(e) =>
              set(i, {
                ...c,
                max: e.target.value === '' ? undefined : { value: Number(e.target.value), inclusive: c.max?.inclusive ?? true },
              })
            }
            className="w-20 border rounded p-1.5 bg-background"
          />
          <button
            type="button"
            aria-label="حذف الشرط"
            onClick={() => onChange(conditions.filter((_, j) => j !== i))}
            disabled={conditions.length === 1}
            className="px-2 text-muted-foreground hover:text-destructive disabled:opacity-30"
          >
            ×
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          onChange([
            ...conditions,
            { metric: { kind: 'SUBJECT_AVERAGE', subject: subjects[0]?.code ?? 'MATH' }, min: { value: 10, inclusive: false }, max: { value: 14, inclusive: true } },
          ])
        }
        className="text-xs underline"
      >
        + شرط
      </button>
    </div>
  );
}
