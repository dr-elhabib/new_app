import { isAverageMismatch, type ResolvedTermAverage } from '@oriachad/shared';
import { cn } from '@/lib/utils';

const SOURCE_AR: Record<NonNullable<ResolvedTermAverage['source']>, string> = {
  IMPORTED: 'رسمي (مستورد)',
  MANUAL: 'رسمي (مُدخل)',
  COMPUTED: 'محسوب',
};

interface AverageCellProps {
  studentName: string;
  /** Text in the input: the official average being typed or stored, '' when there is none. */
  inputValue: string;
  isDirty: boolean;
  resolved: ResolvedTermAverage;
  /** Names of the subjects with no mark, for the "incomplete" hint. */
  missingSubjectNames: string[];
  onChange: (value: string) => void;
  onBlur: () => void;
}

/**
 * The «المعدل» cell of the grade grid: an input for the official term average
 * (decision D1), with the computed average as placeholder and a one-word source caption.
 */
export function AverageCell({
  studentName,
  inputValue,
  isDirty,
  resolved,
  missingSubjectNames,
  onChange,
  onBlur,
}: AverageCellProps) {
  const computed = resolved.computed;
  const mismatch = isAverageMismatch(resolved);
  const caption =
    resolved.source !== null
      ? SOURCE_AR[resolved.source]
      : computed.value !== null
        ? 'ناقص'
        : null;
  const hint = mismatch
    ? `المعدل المحسوب من العلامات: ${computed.value?.toFixed(2)}`
    : resolved.source === null && missingSubjectNames.length > 0
      ? `علامات ناقصة: ${missingSubjectNames.join('، ')}`
      : undefined;
  const value = resolved.value;

  return (
    <td className="px-2 py-1 text-center whitespace-nowrap" title={hint}>
      <input
        type="text"
        inputMode="decimal"
        aria-label={`المعدل الفصلي الرسمي لـ ${studentName}`}
        value={inputValue}
        placeholder={computed.value !== null ? computed.value.toFixed(2) : '--'}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className={cn(
          'w-14 h-7 text-center text-xs font-bold rounded-md tabular-nums border transition-colors focus:outline-none focus-visible:ring-2',
          isDirty
            ? 'bg-amber-50 text-amber-900 border-amber-300 focus-visible:ring-amber-400'
            : value === null
              ? 'bg-transparent text-slate-500 border-slate-200 placeholder:text-slate-400 focus-visible:ring-brand/15'
              : value >= 10
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/90 placeholder:text-emerald-700 focus-visible:ring-emerald-300'
                : 'bg-rose-50 text-rose-700 border-rose-200/90 placeholder:text-rose-700 focus-visible:ring-rose-300',
        )}
      />
      {caption && (
        <div
          className={cn(
            'mt-0.5 text-[10px] leading-tight',
            mismatch ? 'text-amber-700 font-semibold' : 'text-slate-400',
          )}
        >
          {mismatch ? `${caption} ⚠` : caption}
        </div>
      )}
      {hint && <span className="sr-only">{hint}</span>}
    </td>
  );
}
