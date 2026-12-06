'use client';

import { useEffect, useId, useState } from 'react';
import { ChevronDown, ChevronUp, Save, SlidersHorizontal } from 'lucide-react';
import {
  type LevelStreamRuleSettings,
  orientationLevelLabelAr,
  type PreOrientationSettingsBody,
  type PreOrientationSettingsScope,
  type PreOrientationSettingsView,
  type TargetStreamCapacitySettings,
} from '@oriachad/shared';
import { ListPage } from '@/components/list-page';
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
  'h-9 w-24 rounded-xl border border-slate-200 bg-white px-2.5 text-sm text-slate-800 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 disabled:bg-slate-100';

function NumberField({
  label,
  value,
  onChange,
  disabled,
  step = 1,
  placeholder,
  unit,
}: {
  label: string;
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  disabled: boolean;
  step?: number;
  placeholder?: string;
  unit?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[11px] font-medium text-slate-500">
        {label}
      </label>
      <div className="relative flex items-center">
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
          className={unit ? `${inputClass} pe-8` : inputClass}
        />
        {unit && (
          <span className="pointer-events-none absolute end-2.5 text-[11px] font-medium text-slate-400">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

/** The year's admission rules per level/stream and seats per target stream; saving bumps the settings version. */
export function PreOrientationSettingsForm({
  settings,
  scope,
  disabled,
  defaultCollapsed = false,
  onSave,
}: {
  settings: PreOrientationSettingsView;
  scope: PreOrientationSettingsScope;
  disabled: boolean;
  defaultCollapsed?: boolean;
  onSave: (body: PreOrientationSettingsBody) => Promise<void>;
}) {
  const [rules, setRules] = useState<Record<string, RuleDraft>>(settings.body.levelStreamRules);
  const [seats, setSeats] = useState<Record<string, SeatsDraft>>(settings.body.targetStreams);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  useEffect(() => {
    setRules(settings.body.levelStreamRules);
    setSeats(settings.body.targetStreams);
  }, [settings]);

  useEffect(() => {
    setCollapsed(defaultCollapsed);
  }, [defaultCollapsed]);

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

  const totalSeatsAll = scope.streamOptions.reduce((sum, o) => {
    const full = completeSeats(seats[String(o.id)]);
    return sum + (full ? Math.max(0, full.classes * full.maxPerClass - full.reservedSeats) : 0);
  }, 0);

  return (
    <ListPage.Card className="overflow-hidden">
      <section aria-labelledby="po-settings-title">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            className="flex items-center gap-2 text-start"
          >
            <SlidersHorizontal className="size-4 text-slate-500" aria-hidden="true" />
            <h2 id="po-settings-title" className="text-sm font-bold text-slate-900">
              إعدادات السنة (تشترك فيها المحطتان)
            </h2>
            <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {scope.levels.length} مستويات · {scope.streamOptions.length} شعب
            </span>
          </button>

          <div className="flex items-center gap-2">
            {!collapsed && (
              <Button
                type="button"
                onClick={save}
                disabled={locked}
                className="h-8 gap-1.5 rounded-xl bg-[#1E293B] px-3 text-xs text-white hover:bg-[#0F172A]"
              >
                <Save className="size-3.5" aria-hidden="true" />
                <span>{saving ? 'جارٍ الحفظ…' : 'حفظ الإعدادات'}</span>
              </Button>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <span>{collapsed ? 'عرض الإعدادات' : 'إخفاء'}</span>
              {collapsed ? (
                <ChevronDown className="size-3.5" aria-hidden="true" />
              ) : (
                <ChevronUp className="size-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {!collapsed && (
          <div className="space-y-5 border-t border-slate-100 p-4">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-700">شروط القبول حسب المستوى</h3>
                <span className="text-[11px] text-slate-400">تُطبق تلقائياً عند فرز المترشحين</span>
              </div>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {scope.levels.map((l) => (
                  <fieldset key={l.key} className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">
                        {orientationLevelLabelAr(l.levelCode, l.sourceStreamCode)}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                        مستوى توجيه
                      </span>
                    </div>
                    <div className="flex flex-wrap items-end gap-3">
                      <NumberField label="معدل القبول" unit="/20" step={0.01} value={rules[l.key]?.admissionAverage} disabled={locked} onChange={(v) => setRule(l.key, 'admissionAverage', v)} />
                      <NumberField label="السن الأقصى (31 ديسمبر)" unit="سنة" value={rules[l.key]?.maxAge} disabled={locked} onChange={(v) => setRule(l.key, 'maxAge', v)} />
                      <NumberField label="الإعادات السابقة الأقصى" value={rules[l.key]?.maxRepeats} disabled={locked} onChange={(v) => setRule(l.key, 'maxRepeats', v)} />
                    </div>
                  </fieldset>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-700">المقاعد حسب الشعبة</h3>
                <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 tabular-nums">
                  إجمالي المقاعد المتاحة: {totalSeatsAll} مقعداً
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {scope.streamOptions.map((o) => {
                  const s = seats[String(o.id)];
                  const full = completeSeats(s);
                  const total = full ? Math.max(0, full.classes * full.maxPerClass - full.reservedSeats) : null;
                  return (
                    <fieldset key={o.id} className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5">
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800">{o.nameAr}</span>
                        <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums">
                          المقاعد المتاحة: {total ?? '—'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-end gap-3">
                        <NumberField label="عدد الأقسام" value={s?.classes} disabled={locked} onChange={(v) => setSeat(o.id, 'classes', v)} />
                        <NumberField label="الحد الأقصى للقسم" value={s?.maxPerClass} disabled={locked} onChange={(v) => setSeat(o.id, 'maxPerClass', v)} />
                        <NumberField label="مقاعد محجوزة" value={s?.reservedSeats} disabled={locked} onChange={(v) => setSeat(o.id, 'reservedSeats', v)} />
                        <NumberField label="عتبة خاصة" step={0.01} placeholder="عتبة الملمح" value={s?.threshold} disabled={locked} onChange={(v) => setSeat(o.id, 'threshold', v)} />
                      </div>
                    </fieldset>
                  );
                })}
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
          </div>
        )}
      </section>
    </ListPage.Card>
  );
}
