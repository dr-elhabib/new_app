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

export function RulesSection({
  rows,
  rowSettings,
  defaults,
  disabled,
  onChangeRow,
  onApplyLevel,
}: {
  rows: OrganizationRow[];
  rowSettings: OrganizationSettingsBody['rows'];
  defaults: OrganizationDefaults;
  disabled: boolean;
  onChangeRow: (key: string, next: OrganizationRowSettings) => void;
  onApplyLevel: (levelCode: string, source: OrganizationRowSettings) => void;
}) {
  const levels = [...new Set(rows.map((r) => r.levelCode))];

  return (
    <div className="space-y-4">
      {levels.map((levelCode) => {
        const lvlRows = rows.filter((r) => r.levelCode === levelCode);
        const firstRow = lvlRows[0]!;
        const firstSettings = rowSettings[firstRow.key] ?? emptyRowSettings();

        return (
          <div key={levelCode} className="space-y-2 rounded-xl border border-slate-200/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">{levelCode}</span>
              {lvlRows.length > 1 && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onApplyLevel(levelCode, firstSettings)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  تطبيق على كل صفوف المستوى
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-1.5 pe-2 text-start font-semibold">الصف</th>
                    <th className="py-1.5 pe-2 text-start font-semibold">معدل الانتقال (/20)</th>
                    <th className="py-1.5 pe-2 text-start font-semibold">أقصى سن للإعادة</th>
                    <th className="py-1.5 pe-2 text-start font-semibold">أقصى إعادات</th>
                    <th className="py-1.5 text-start font-semibold">نسبة النجاح في الامتحان (٪)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lvlRows.map((row) => {
                    const cur = rowSettings[row.key] ?? emptyRowSettings();
                    const def = defaults.rows[row.key];
                    const showExam = row.levelCode === '4AM' || row.levelCode === '3AS';
                    return (
                      <tr key={row.key}>
                        <td className="py-2 pe-2 font-medium text-slate-800">{row.labelAr}</td>
                        <td className="py-2 pe-2">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              step="0.25"
                              min={0}
                              max={20}
                              disabled={disabled}
                              aria-label={`معدل الانتقال — ${row.labelAr}`}
                              value={cur.admissionAverage ?? ''}
                              placeholder={String(def?.admissionAverage ?? 10)}
                              onChange={(e) =>
                                onChangeRow(row.key, {
                                  ...cur,
                                  admissionAverage:
                                    e.target.value === '' ? null : Number(e.target.value),
                                })
                              }
                              className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                            />
                            <span className="text-[10px] text-slate-400">
                              {cur.admissionAverage !== null
                                ? VALUE_SOURCE_AR.MANUAL
                                : VALUE_SOURCE_AR[def?.sources.admissionAverage ?? 'DEFAULT_GENERAL']}
                            </span>
                          </div>
                        </td>
                        <td className="py-2 pe-2">
                          <input
                            type="number"
                            min={10}
                            max={30}
                            disabled={disabled}
                            aria-label={`أقصى سن — ${row.labelAr}`}
                            value={cur.maxAge ?? ''}
                            placeholder="مطلوب"
                            onChange={(e) =>
                              onChangeRow(row.key, {
                                ...cur,
                                maxAge: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                            className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                          />
                        </td>
                        <td className="py-2 pe-2">
                          <input
                            type="number"
                            min={0}
                            max={5}
                            disabled={disabled}
                            aria-label={`أقصى إعادات — ${row.labelAr}`}
                            value={cur.maxRepeats ?? ''}
                            placeholder={String(def?.maxRepeats ?? 1)}
                            onChange={(e) =>
                              onChangeRow(row.key, {
                                ...cur,
                                maxRepeats: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                            className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                          />
                        </td>
                        <td className="py-2">
                          {showExam ? (
                            <input
                              type="number"
                              min={0}
                              max={100}
                              disabled={disabled}
                              aria-label={`نسبة الامتحان — ${row.labelAr}`}
                              value={cur.expectedExamPassRate ?? ''}
                              placeholder="—"
                              onChange={(e) =>
                                onChangeRow(row.key, {
                                  ...cur,
                                  expectedExamPassRate:
                                    e.target.value === '' ? null : Number(e.target.value),
                                })
                              }
                              className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                            />
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}
