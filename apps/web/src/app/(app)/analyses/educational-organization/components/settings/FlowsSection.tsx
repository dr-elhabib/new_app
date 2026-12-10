import {
  type OrganizationDefaults,
  type OrganizationRow,
  type OrganizationSettingsBody,
  VALUE_SOURCE_AR,
} from '@oriachad/shared';

export function FlowsSection({
  rows,
  flows,
  defaults,
  rowSettings,
  disabled,
  onChangeFlow,
}: {
  rows: OrganizationRow[];
  flows: OrganizationSettingsBody['flows'];
  defaults: OrganizationDefaults;
  rowSettings: OrganizationSettingsBody['rows'];
  disabled: boolean;
  onChangeFlow: (source: string, target: string, rate: number) => void;
}) {
  const rowMap = new Map(rows.map((r) => [r.key, r]));
  const sources = rows.filter(
    (r) => rowSettings[r.key]?.open !== false && (defaults.flows[r.key]?.length ?? 0) > 0,
  );

  return (
    <div className="space-y-4">
      {sources.map((src) => {
        const targets = defaults.flows[src.key] ?? [];
        const typedSource = flows[src.key] ?? {};
        const sum = targets.reduce(
          (acc, t) => acc + (typedSource[t.to] ?? t.ratePct ?? 0),
          0,
        );
        const ok = Math.abs(sum - 100) <= 0.05;

        return (
          <div key={src.key} className="space-y-2 rounded-xl border border-slate-200/80 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">{src.labelAr}</span>
              <span
                className={`text-xs font-bold tabular-nums ${
                  ok ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                المجموع {Number(sum.toFixed(1))}٪ {ok ? '✓' : '✗'}
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {targets.map((t) => {
                const targetRow = rowMap.get(t.to);
                const isClosed = rowSettings[t.to]?.open === false;
                const val = typedSource[t.to] ?? t.ratePct ?? '';
                const closedWithNonZero = isClosed && Number(val || 0) > 0;
                return (
                  <label
                    key={t.to}
                    className={`flex items-center justify-between gap-2 rounded-lg border p-2 text-xs ${
                      closedWithNonZero
                        ? 'border-rose-300 bg-rose-50/50'
                        : isClosed
                          ? 'border-slate-100 opacity-50'
                          : 'border-slate-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-800">
                        {targetRow?.labelAr ?? t.to}
                      </div>
                      <div
                        className={`text-[10px] ${
                          closedWithNonZero ? 'font-semibold text-rose-700' : 'text-slate-400'
                        }`}
                      >
                        {closedWithNonZero
                          ? 'شعبة مغلقة — يجب تصفير النسبة'
                          : isClosed
                            ? 'شعبة مغلقة'
                            : t.source === 'DEFAULT_LAST_YEAR_FLOW'
                              ? `${t.historyCount} من ${t.historyTotal}`
                              : VALUE_SOURCE_AR[t.source]}
                      </div>
                    </div>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={100}
                      disabled={disabled || (isClosed && !closedWithNonZero)}
                      aria-label={`${src.labelAr} -> ${targetRow?.labelAr ?? t.to}`}
                      value={val}
                      onChange={(e) =>
                        onChangeFlow(
                          src.key,
                          t.to,
                          e.target.value === '' ? 0 : Number(e.target.value),
                        )
                      }
                      className="h-8 w-20 shrink-0 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
