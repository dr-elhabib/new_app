import type { StudentDelta, TermAnalysisResult } from '@oriachad/shared';
import { formatAverageAr, formatDeltaAr } from '@/lib/dashboard-format';

function DeltaList({ titleAr, rows, emptyAr }: { titleAr: string; rows: StudentDelta[]; emptyAr: string }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-sm font-semibold text-slate-700">{titleAr}</h3>
      {rows.length === 0 ? (
        <p className="text-xs text-slate-500">{emptyAr}</p>
      ) : (
        <ul className="text-xs divide-y divide-slate-100">
          {rows.map((d) => (
            <li key={d.studentId} className="flex justify-between gap-3 py-1.5">
              <span className="font-semibold text-slate-800">{d.nameAr}</span>
              <span className="tabular-nums text-slate-600">
                {formatAverageAr(d.previous)} ← {formatAverageAr(d.current)} ({formatDeltaAr(d.delta)})
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Students whose average dropped or rose by at least the threshold since the previous term. */
export function ProgressLists({ progress }: { progress: NonNullable<TermAnalysisResult['progress']> }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <DeltaList titleAr="تراجع ملحوظ" rows={progress.declined} emptyAr="لا يوجد تلميذ تراجع معدله بشكل ملحوظ." />
      <DeltaList titleAr="تحسن ملحوظ" rows={progress.improved} emptyAr="لا يوجد تلميذ تحسن معدله بشكل ملحوظ." />
    </div>
  );
}
