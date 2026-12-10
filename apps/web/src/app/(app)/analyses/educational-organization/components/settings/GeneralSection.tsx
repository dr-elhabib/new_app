import type { OrganizationSettingsBody } from '@oriachad/shared';

export function GeneralSection({
  general,
  disabled,
  onChange,
}: {
  general: OrganizationSettingsBody['general'];
  disabled: boolean;
  onChange: (next: OrganizationSettingsBody['general']) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <label className="space-y-1 text-xs">
        <span className="font-semibold text-slate-700">الحد الأقصى الافتراضي للفوج (تلميذ)</span>
        <input
          type="number"
          min={1}
          max={60}
          disabled={disabled}
          value={general.defaultMaxPerGroup}
          onChange={(e) =>
            onChange({ ...general, defaultMaxPerGroup: Number(e.target.value) || 40 })
          }
          className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs tabular-nums"
        />
      </label>

      <label className="space-y-1 text-xs">
        <span className="font-semibold text-slate-700">الحد الأدنى لفتح فوج (تلميذ)</span>
        <input
          type="number"
          min={0}
          max={60}
          disabled={disabled}
          value={general.minGroupSize}
          onChange={(e) => onChange({ ...general, minGroupSize: Number(e.target.value) || 0 })}
          className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs tabular-nums"
        />
      </label>

      <label className="space-y-1 text-xs">
        <span className="font-semibold text-slate-700">هامش الاكتظاظ المقبول (تلميذ/فوج)</span>
        <input
          type="number"
          min={0}
          max={10}
          disabled={disabled}
          value={general.overcrowdingTolerance}
          onChange={(e) =>
            onChange({ ...general, overcrowdingTolerance: Number(e.target.value) || 0 })
          }
          className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs tabular-nums"
        />
      </label>

      <label className="space-y-1 text-xs">
        <span className="font-semibold text-slate-700">الحجرات المتاحة (فارغ = دون قيد)</span>
        <input
          type="number"
          min={0}
          max={300}
          disabled={disabled}
          value={general.rooms ?? ''}
          placeholder="دون قيد"
          onChange={(e) =>
            onChange({
              ...general,
              rooms: e.target.value === '' ? null : Number(e.target.value),
            })
          }
          className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs tabular-nums"
        />
      </label>
    </div>
  );
}
