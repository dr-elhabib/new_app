import Link from 'next/link';

const ICON = { OK: '✓', WARNING: '⚠', BLOCKING: '✗' } as const;
const TONE = {
  OK: 'text-emerald-700',
  WARNING: 'text-amber-700',
  BLOCKING: 'text-destructive',
} as const;

export interface ReadinessListItem<C extends string> {
  code: C;
  level: 'OK' | 'WARNING' | 'BLOCKING';
  count?: number;
  detailAr?: string[];
  fixHref?: string;
}

/**
 * What an analysis needs, each problem linked to the screen that fixes it. Generic over
 * the analysis' readiness codes: each analysis passes its own wording.
 */
export function ReadinessList<C extends string>({
  items,
  problemAr,
  okAr,
}: {
  items: ReadonlyArray<ReadinessListItem<C>>;
  problemAr: Record<C, string>;
  okAr: Record<C, string>;
}) {
  return (
    <section aria-labelledby="readiness-title" className="p-4 border rounded-lg bg-card">
      <h2 id="readiness-title" className="text-sm font-semibold mb-2">
        جاهزية البيانات
      </h2>
      <ul className="space-y-1 text-sm">
        {items.map((i) => (
          <li key={i.code} className={TONE[i.level]}>
            <div className="flex items-center gap-2">
              <span aria-hidden>{ICON[i.level]}</span>
              <span>
                {i.level === 'OK' ? okAr[i.code] : problemAr[i.code]}
                {i.count !== undefined && i.level !== 'OK' && ` (${i.count})`}
              </span>
              {i.fixHref && i.level !== 'OK' && (
                <Link href={i.fixHref} className="underline text-xs">
                  إصلاح
                </Link>
              )}
            </div>
            {i.level !== 'OK' && i.detailAr && i.detailAr.length > 0 && (
              <ul className="ms-6 mt-0.5 text-xs text-slate-600 list-disc">
                {i.detailAr.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
