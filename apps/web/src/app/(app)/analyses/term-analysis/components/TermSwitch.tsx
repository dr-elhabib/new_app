import { TERM_KEY_AR, type TermKey } from '@oriachad/shared';
import { cn } from '@/lib/utils';

export const TERM_OPTIONS: ReadonlyArray<{ key: TermKey; label: string }> = (
  ['T1', 'T2', 'T3', 'ANNUAL'] as const
).map((key) => ({ key, label: TERM_KEY_AR[key] }));

/** Segmented control for the analysed term. */
export function TermSwitch({ value, onChange }: { value: TermKey; onChange: (term: TermKey) => void }) {
  return (
    <div role="group" aria-label="اختيار الفصل" className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/60">
      {TERM_OPTIONS.map((t) => (
        <button
          key={t.key}
          type="button"
          aria-pressed={value === t.key}
          onClick={() => onChange(t.key)}
          className={cn(
            'px-3 py-1 text-xs font-semibold rounded-lg transition-colors',
            value === t.key ? 'bg-[#1E293B] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
