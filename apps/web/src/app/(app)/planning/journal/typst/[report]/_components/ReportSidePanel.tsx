'use client';

import type { FieldBox } from '@oriachad/shared';

const SECTION_LABELS: Record<string, string> = {
  cover: 'الغلاف',
  sector: 'إحصائيات قطاع التدخل',
  information: 'محور الإعلام',
  guidance: 'محور التوجيه المدرسي',
  care: 'محور التكفل النفسي',
  evaluation: 'محور التقويم',
  'free-text': 'ملاحظات واقتراحات',
  signatures: 'التوقيعات',
};

const Y_LINE_TOLERANCE_PT = 3;

/** Orders fields for RTL Tab navigation: page asc, y asc (3pt tolerance), x desc. */
export function fieldOrder(fields: FieldBox[]): string[] {
  return [...fields]
    .sort((a, b) => {
      if (a.page !== b.page) return a.page - b.page;
      if (Math.abs(a.y - b.y) > Y_LINE_TOLERANCE_PT) return a.y - b.y;
      return b.x - a.x;
    })
    .map((f) => f.id);
}

export interface ReportSidePanelProps {
  sections: readonly string[];
  hidden: readonly string[];
  changes: Array<{ id: string; label: string }>;
  onToggleSection(id: string): void;
  onJump(id: string): void;
  onRestoreAll(): void;
  onDownload(): void;
  onPrint(): void;
  busy: boolean;
}

export function ReportSidePanel({
  sections,
  hidden,
  changes,
  onToggleSection,
  onJump,
  onRestoreAll,
  onDownload,
  onPrint,
  busy,
}: ReportSidePanelProps) {
  return (
    <aside className="flex w-full shrink-0 flex-col gap-5 rounded-lg border border-slate-200 bg-white p-4 lg:w-72">
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onDownload}
          className="rounded-md bg-sky-700 px-3 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50"
        >
          تحميل PDF
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onPrint}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          طباعة
        </button>
      </div>

      <div>
        <h2 className="mb-2 text-sm font-semibold text-slate-900">إظهار الأقسام</h2>
        <div className="flex flex-col gap-1.5">
          {sections.map((id) => {
            const visible = !hidden.includes(id);
            return (
              <label key={id} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={visible}
                  onChange={() => onToggleSection(id)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>{SECTION_LABELS[id] ?? id}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">التعديلات ({changes.length})</h2>
          {changes.length > 0 && (
            <button
              type="button"
              onClick={onRestoreAll}
              className="text-xs text-amber-700 hover:underline"
            >
              استرجاع الكل
            </button>
          )}
        </div>
        {changes.length === 0 ? (
          <p className="text-xs text-slate-500">لا توجد تعديلات بعد.</p>
        ) : (
          <ul className="flex max-h-60 flex-col gap-1 overflow-y-auto">
            {changes.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onJump(c.id)}
                  className="w-full truncate rounded px-2 py-1 text-start text-xs text-slate-700 hover:bg-slate-100"
                >
                  {c.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
