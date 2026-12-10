import type { OrganizationFeeder } from '@oriachad/shared';
import { Plus, Trash2 } from 'lucide-react';

export function FeedersSection({
  schoolType,
  feeders,
  disabled,
  onChange,
}: {
  schoolType: 'MIDDLE' | 'SECONDARY';
  feeders: OrganizationFeeder[];
  disabled: boolean;
  onChange: (next: OrganizationFeeder[]) => void;
}) {
  const addFeeder = () => {
    onChange([
      ...feeders,
      {
        id: crypto.randomUUID(),
        nameAr: '',
        registered: 0,
        expectedPass: 0,
        enrolHerePct: schoolType === 'MIDDLE' ? 100 : null,
        toST: schoolType === 'SECONDARY' ? 0 : null,
        toL: schoolType === 'SECONDARY' ? 0 : null,
      },
    ]);
  };

  const update = (idx: number, patch: Partial<OrganizationFeeder>) => {
    onChange(feeders.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">
          {schoolType === 'MIDDLE'
            ? 'المدارس الابتدائية المغذية للسنة الأولى متوسط'
            : 'المتوسطات المغذية للسنة الأولى ثانوي'}
        </p>
        {!disabled && (
          <button
            type="button"
            onClick={addFeeder}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>إضافة مؤسسة</span>
          </button>
        )}
      </div>

      {feeders.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pe-2 text-start font-semibold">المؤسسة</th>
                <th className="py-2 pe-2 text-start font-semibold">المسجلون</th>
                <th className="py-2 pe-2 text-start font-semibold">الناجحون المتوقعون</th>
                {schoolType === 'MIDDLE' ? (
                  <th className="py-2 pe-2 text-start font-semibold">نسبة الالتحاق بنا (٪)</th>
                ) : (
                  <>
                    <th className="py-2 pe-2 text-start font-semibold">إلى ج.م علوم</th>
                    <th className="py-2 pe-2 text-start font-semibold">إلى ج.م آداب</th>
                  </>
                )}
                <th className="py-2 text-start font-semibold" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {feeders.map((f, idx) => (
                <tr key={f.id}>
                  <td className="py-1.5 pe-2">
                    <input
                      type="text"
                      disabled={disabled}
                      value={f.nameAr}
                      placeholder="اسم المؤسسة"
                      onChange={(e) => update(idx, { nameAr: e.target.value })}
                      className="h-8 w-44 rounded-lg border border-slate-200 px-2 text-xs"
                    />
                  </td>
                  <td className="py-1.5 pe-2">
                    <input
                      type="number"
                      min={0}
                      max={2000}
                      disabled={disabled}
                      value={f.registered}
                      onChange={(e) => update(idx, { registered: Number(e.target.value) || 0 })}
                      className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                    />
                  </td>
                  <td className="py-1.5 pe-2">
                    <input
                      type="number"
                      min={0}
                      max={2000}
                      disabled={disabled}
                      value={f.expectedPass}
                      onChange={(e) => update(idx, { expectedPass: Number(e.target.value) || 0 })}
                      className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                    />
                  </td>
                  {schoolType === 'MIDDLE' ? (
                    <td className="py-1.5 pe-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        disabled={disabled}
                        value={f.enrolHerePct ?? 100}
                        onChange={(e) =>
                          update(idx, {
                            enrolHerePct: e.target.value === '' ? null : Number(e.target.value),
                          })
                        }
                        className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                      />
                    </td>
                  ) : (
                    <>
                      <td className="py-1.5 pe-2">
                        <input
                          type="number"
                          min={0}
                          disabled={disabled}
                          value={f.toST ?? 0}
                          onChange={(e) => update(idx, { toST: Number(e.target.value) || 0 })}
                          className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-1.5 pe-2">
                        <input
                          type="number"
                          min={0}
                          disabled={disabled}
                          value={f.toL ?? 0}
                          onChange={(e) => update(idx, { toL: Number(e.target.value) || 0 })}
                          className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                        />
                      </td>
                    </>
                  )}
                  <td className="py-1.5">
                    {!disabled && (
                      <button
                        type="button"
                        aria-label="حذف"
                        onClick={() => onChange(feeders.filter((_, i) => i !== idx))}
                        className="text-rose-600 hover:text-rose-800"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
