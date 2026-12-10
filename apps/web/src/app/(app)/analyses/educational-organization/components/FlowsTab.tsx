import { type OrganizationResult, VALUE_SOURCE_AR } from '@oriachad/shared';

export function FlowsTab({ result }: { result: OrganizationResult }) {
  const labelMap = new Map(result.rows.map((r) => [r.row.key, r.row.labelAr]));

  return (
    <div className="space-y-4">
      {result.flows.map((f) => (
        <div key={f.from} className="rounded-xl border border-slate-200/80 p-3 text-xs">
          <div className="mb-2 flex items-center justify-between font-bold text-slate-900">
            <span>{labelMap.get(f.from) ?? f.from}</span>
            <span className="tabular-nums">الناجحون: {f.passers}</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {f.to.map((t) => (
              <div
                key={t.key}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
              >
                <div>
                  <div className="font-medium text-slate-800">{labelMap.get(t.key) ?? t.key}</div>
                  <div className="text-[10px] text-slate-500">{VALUE_SOURCE_AR[t.source]}</div>
                </div>
                <div className="text-end font-semibold tabular-nums">
                  {t.count} ({t.ratePct}٪)
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
