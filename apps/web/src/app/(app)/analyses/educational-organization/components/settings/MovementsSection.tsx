import {
  type OrganizationDefaults,
  type OrganizationRow,
  type OrganizationRowSettings,
  type OrganizationSettingsBody,
  VALUE_SOURCE_AR,
} from '@oriachad/shared';

function emptyRowSettings(): OrganizationRowSettings {
  return {
    open: true,
    admissionAverage: null,
    maxAge: null,
    maxRepeats: null,
    expectedExamPassRate: null,
    maxPerGroup: null,
    approvedGroups: null,
    expectedIncoming: null,
    expectedOutgoing: null,
  };
}

export function MovementsSection({
  rows,
  rowSettings,
  defaults,
  disabled,
  onChangeRow,
}: {
  rows: OrganizationRow[];
  rowSettings: OrganizationSettingsBody['rows'];
  defaults: OrganizationDefaults;
  disabled: boolean;
  onChangeRow: (key: string, next: OrganizationRowSettings) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-start text-xs">
        <thead>
          <tr className="border-b border-slate-200 text-slate-500">
            <th className="py-2 pe-2 text-start font-semibold">الصف</th>
            <th className="py-2 pe-2 text-start font-semibold">الوافدون المتوقعون</th>
            <th className="py-2 text-start font-semibold">المحوّلون المتوقعون</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => {
            const cur = rowSettings[row.key] ?? emptyRowSettings();
            const def = defaults.rows[row.key];
            return (
              <tr key={row.key}>
                <td className="py-2 pe-2 font-medium text-slate-800">{row.labelAr}</td>
                <td className="py-2 pe-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={500}
                      disabled={disabled}
                      value={cur.expectedIncoming ?? ''}
                      placeholder={String(def?.expectedIncoming ?? 0)}
                      onChange={(e) =>
                        onChangeRow(row.key, {
                          ...cur,
                          expectedIncoming:
                            e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                    />
                    <span className="text-[10px] text-slate-400">
                      {cur.expectedIncoming !== null
                        ? VALUE_SOURCE_AR.MANUAL
                        : VALUE_SOURCE_AR[def?.sources.expectedIncoming ?? 'DEFAULT_ENROLLMENTS']}
                    </span>
                  </div>
                </td>
                <td className="py-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={500}
                      disabled={disabled}
                      value={cur.expectedOutgoing ?? ''}
                      placeholder={String(def?.expectedOutgoing ?? 0)}
                      onChange={(e) =>
                        onChangeRow(row.key, {
                          ...cur,
                          expectedOutgoing:
                            e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                    />
                    <span className="text-[10px] text-slate-400">
                      {cur.expectedOutgoing !== null
                        ? VALUE_SOURCE_AR.MANUAL
                        : VALUE_SOURCE_AR[def?.sources.expectedOutgoing ?? 'DEFAULT_ENROLLMENTS']}
                    </span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
