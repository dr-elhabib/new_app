'use client';

import { useEffect, useId, useState } from 'react';
import {
  type LevelStreamRuleSettings,
  orientationLevelLabelAr,
  type PreOrientationSettingsBody,
  type PreOrientationSettingsScope,
  type PreOrientationSettingsView,
  type TargetStreamCapacitySettings,
} from '@oriachad/shared';
import { Button } from '@/components/ui/button';

type RuleDraft = Partial<LevelStreamRuleSettings>;
type SeatsDraft = Partial<TargetStreamCapacitySettings>;

const RULE_KEYS = ['admissionAverage', 'maxAge', 'maxRepeats'] as const;
const SEAT_KEYS = ['classes', 'maxPerClass', 'reservedSeats'] as const;

/** A row is saved only when its required fields are all filled: nothing is invented for the adviser. */
function completeRule(d: RuleDraft | undefined): LevelStreamRuleSettings | null {
  return d && RULE_KEYS.every((k) => typeof d[k] === 'number')
    ? { admissionAverage: d.admissionAverage!, maxAge: d.maxAge!, maxRepeats: d.maxRepeats! }
    : null;
}

function completeSeats(d: SeatsDraft | undefined): TargetStreamCapacitySettings | null {
  return d && SEAT_KEYS.every((k) => typeof d[k] === 'number')
    ? { classes: d.classes!, maxPerClass: d.maxPerClass!, reservedSeats: d.reservedSeats!, threshold: d.threshold ?? null }
    : null;
}

const isPartial = (d: RuleDraft | SeatsDraft | undefined, keys: readonly string[]) =>
  d !== undefined && keys.some((k) => typeof (d as Record<string, unknown>)[k] === 'number') &&
  !keys.every((k) => typeof (d as Record<string, unknown>)[k] === 'number');

const inputClass =
  'w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100';

function NumberField({
  label,
  value,
  onChange,
  disabled,
  step = 1,
  placeholder,
}: {
  label: string;
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  disabled: boolean;
  step?: number;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[11px] text-slate-500">
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        step={step}
        min={0}
        value={value ?? ''}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        className={inputClass}
      />
    </div>
  );
}

/** The year's admission rules per level/stream and seats per target stream; saving bumps the settings version. */
export function PreOrientationSettingsForm({
  settings,
  scope,
  disabled,
  onSave,
}: {
  settings: PreOrientationSettingsView;
  scope: PreOrientationSettingsScope;
  disabled: boolean;
  onSave: (body: PreOrientationSettingsBody) => Promise<void>;
}) {
  const [rules, setRules] = useState<Record<string, RuleDraft>>(settings.body.levelStreamRules);
  const [seats, setSeats] = useState<Record<string, SeatsDraft>>(settings.body.targetStreams);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRules(settings.body.levelStreamRules);
    setSeats(settings.body.targetStreams);
  }, [settings]);

  const setRule = (key: string, field: keyof LevelStreamRuleSettings, value: number | null) =>
    setRules((r) => ({ ...r, [key]: { ...r[key], [field]: value ?? undefined } }));
  const setSeat = (id: number, field: keyof TargetStreamCapacitySettings, value: number | null) =>
    setSeats((s) => ({ ...s, [String(id)]: { ...s[String(id)], [field]: field === 'threshold' ? value : (value ?? undefined) } }));

  const save = async () => {
    const partial =
      scope.levels.some((l) => isPartial(rules[l.key], RULE_KEYS)) ||
      scope.streamOptions.some((o) => isPartial(seats[String(o.id)], SEAT_KEYS));
    if (partial) {
      setError('أكمل كل حقول السطر أو اتركه فارغًا.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const levelStreamRules = Object.fromEntries(
        Object.entries(rules).flatMap(([k, d]) => {
          const full = completeRule(d);
          return full ? [[k, full]] : [];
        }),
      );
      const targetStreams = Object.fromEntries(
        Object.entries(seats).flatMap(([k, d]) => {
          const full = completeSeats(d);
          return full ? [[k, full]] : [];
        }),
      );
      await onSave({ ...settings.body, levelStreamRules, targetStreams });
    } finally {
      setSaving(false);
    }
  };

  const locked = disabled || saving;
  if (scope.levels.length === 0) {
    return <p className="text-sm text-slate-500">لا يوجد تلاميذ في مستويات التوجيه هذه السنة.</p>;
  }

  return (
    <section aria-labelledby="po-settings-title" className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <h2 id="po-settings-title" className="text-sm font-semibold text-slate-800">
        إعدادات السنة (تشترك فيها المحطتان)
      </h2>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold text-slate-600">شروط القبول حسب المستوى</h3>
        {scope.levels.map((l) => (
          <fieldset key={l.key} className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-100 p-2">
            <legend className="px-1 text-xs font-medium text-slate-700">
              {orientationLevelLabelAr(l.levelCode, l.sourceStreamCode)}
            </legend>
            <NumberField label="معدل القبول" step={0.01} value={rules[l.key]?.admissionAverage} disabled={locked} onChange={(v) => setRule(l.key, 'admissionAverage', v)} />
            <NumberField label="السن الأقصى (31 ديسمبر)" value={rules[l.key]?.maxAge} disabled={locked} onChange={(v) => setRule(l.key, 'maxAge', v)} />
            <NumberField label="الإعادات السابقة الأقصى" value={rules[l.key]?.maxRepeats} disabled={locked} onChange={(v) => setRule(l.key, 'maxRepeats', v)} />
          </fieldset>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold text-slate-600">المقاعد حسب الشعبة</h3>
        {scope.streamOptions.map((o) => {
          const s = seats[String(o.id)];
          const full = completeSeats(s);
          const total = full ? Math.max(0, full.classes * full.maxPerClass - full.reservedSeats) : null;
          return (
            <fieldset key={o.id} className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-100 p-2">
              <legend className="px-1 text-xs font-medium text-slate-700">{o.nameAr}</legend>
              <NumberField label="عدد الأقسام" value={s?.classes} disabled={locked} onChange={(v) => setSeat(o.id, 'classes', v)} />
              <NumberField label="الحد الأقصى للقسم" value={s?.maxPerClass} disabled={locked} onChange={(v) => setSeat(o.id, 'maxPerClass', v)} />
              <NumberField label="مقاعد محجوزة" value={s?.reservedSeats} disabled={locked} onChange={(v) => setSeat(o.id, 'reservedSeats', v)} />
              <NumberField label="عتبة خاصة" step={0.01} placeholder="عتبة الملمح" value={s?.threshold} disabled={locked} onChange={(v) => setSeat(o.id, 'threshold', v)} />
              <span className="pb-1 text-xs text-slate-600">المقاعد المتاحة: {total ?? '—'}</span>
            </fieldset>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="button" onClick={save} disabled={locked}>
          {saving ? 'جارٍ الحفظ…' : 'حفظ الإعدادات'}
        </Button>
      </div>
    </section>
  );
}
