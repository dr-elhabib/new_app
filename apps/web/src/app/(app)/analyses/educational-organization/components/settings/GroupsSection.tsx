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

export function GroupsSection({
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
            <th className="py-2 pe-2 text-start font-semibold">مفتوح</th>
            <th className="py-2 pe-2 text-start font-semibold">الحالية</th>
            <th className="py-2 pe-2 text-start font-semibold">التلاميذ</th>
            <th className="py-2 pe-2 text-start font-semibold">الأقصى للفوج</th>
            <th className="py-2 text-start font-semibold">الأفواج المعتمدة</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => {
            const cur = rowSettings[row.key] ?? emptyRowSettings();
            const def = defaults.rows[row.key];
            const approvedManual = cur.approvedGroups !== null;
            return (
              <tr key={row.key}>
                <td className="py-2 pe-2 font-medium text-slate-800">{row.labelAr}</td>
                <td className="py-2 pe-2">
                  <input
                    type="checkbox"
                    disabled={disabled}
                    aria-label={`مفتوح — ${row.labelAr}`}
                    checked={cur.open}
                    onChange={(e) => onChangeRow(row.key, { ...cur, open: e.target.checked })}
                  />
                </td>
                <td className="py-2 pe-2 tabular-nums text-slate-600">{def?.currentGroups ?? 0}</td>
                <td className="py-2 pe-2 tabular-nums text-slate-600">
                  {def?.currentStudents ?? 0}
                </td>
                <td className="py-2 pe-2">
                  <input
                    type="number"
                    min={1}
                    max={60}
                    disabled={disabled}
                    aria-label={`الأقصى للفوج — ${row.labelAr}`}
                    value={cur.maxPerGroup ?? ''}
                    placeholder={String(def?.maxPerGroup ?? 40)}
                    onChange={(e) =>
                      onChangeRow(row.key, {
                        ...cur,
                        maxPerGroup: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                  />
                </td>
                <td className="py-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      disabled={disabled}
                      aria-label={`الأفواج المعتمدة — ${row.labelAr}`}
                      value={cur.approvedGroups ?? ''}
                      placeholder={String(def?.approvedGroups ?? 0)}
                      onChange={(e) =>
                        onChangeRow(row.key, {
                          ...cur,
                          approvedGroups:
                            e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className={`h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums ${
                        approvedManual ? 'text-slate-900 font-semibold' : 'text-slate-400'
                      }`}
                    />
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                      {approvedManual
                        ? VALUE_SOURCE_AR.MANUAL
                        : VALUE_SOURCE_AR[def?.sources.approvedGroups ?? 'DEFAULT_CLASSES']}
                    </span>
                    {approvedManual && !disabled && (
                      <button
                        type="button"
                        onClick={() => onChangeRow(row.key, { ...cur, approvedGroups: null })}
                        className="text-[10px] font-semibold text-sky-700 hover:underline"
                      >
                        رجوع للافتراضي
                      </button>
                    )}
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
