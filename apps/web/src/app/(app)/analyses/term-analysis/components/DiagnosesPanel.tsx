import type { TermAnalysisResult } from '@oriachad/shared';

interface DiagnosesPanelProps {
  result: TermAnalysisResult;
  /** Actions work on the saved copy: disabled until the result is saved. */
  canAct: boolean;
  busy: boolean;
  onAcceptGroup: (ruleId: number) => void;
  onPlanInterview: (ruleId: number, studentId: number) => void;
}

/** The student rule that put this student under this diagnosis (first one if several did). */
export function ruleIdFor(result: TermAnalysisResult, diagnosisId: number, studentId: number): number | null {
  const f = result.findings.find(
    (x) => x.target.kind === 'STUDENT' && x.target.id === studentId && x.diagnosis.id === diagnosisId,
  );
  return f?.ruleId ?? null;
}

/** Findings grouped by diagnosis, each with its "why" lines, and the actions they lead to. */
export function DiagnosesPanel({ result, canAct, busy, onAcceptGroup, onPlanInterview }: DiagnosesPanelProps) {
  if (result.byDiagnosis.length === 0) {
    return <p className="text-sm text-slate-500">لا توجد تشخيصات لهذا الفصل حسب الشروط المحددة.</p>;
  }
  return (
    <div className="space-y-4">
      {!canAct && (
        <p className="text-xs text-amber-700">احفظ النتيجة أولاً لإنشاء فوج أو برمجة مقابلة.</p>
      )}
      {result.proposedGroups.length > 0 && (
        <section className="space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-700">أفواج إرشادية مقترحة</h3>
          <ul className="space-y-1">
            {result.proposedGroups.map((g) => (
              <li key={g.ruleId} className="flex items-center justify-between gap-3 text-xs">
                <span>{`${g.nameAr} (${g.studentIds.length} تلميذ)`}</span>
                <button
                  type="button"
                  disabled={!canAct || busy}
                  aria-label={`إنشاء فوج «${g.nameAr}»`}
                  onClick={() => onAcceptGroup(g.ruleId)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50 disabled:opacity-40"
                >
                  إنشاء فوج
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {result.byDiagnosis.map((group) => (
        <section key={group.diagnosis.id} className="space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-800">
            {group.diagnosis.titleAr}
            <span className="ms-1.5 text-xs font-normal text-slate-500">{group.diagnosis.categoryAr}</span>
          </h3>
          <ul className="divide-y divide-slate-100 text-xs">
            {group.students.map((s) => {
              const ruleId = ruleIdFor(result, group.diagnosis.id, s.studentId);
              return (
                <li key={s.studentId} className="flex items-start justify-between gap-3 py-1.5">
                  <div>
                    <div className="font-semibold text-slate-800">{s.nameAr}</div>
                    {s.whyAr.map((line) => (
                      <div key={line} className="text-slate-600">
                        {line}
                      </div>
                    ))}
                  </div>
                  {ruleId !== null && (
                    <button
                      type="button"
                      disabled={!canAct || busy}
                      aria-label={`برمجة مقابلة لـ ${s.nameAr}`}
                      onClick={() => onPlanInterview(ruleId, s.studentId)}
                      className="shrink-0 rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50 disabled:opacity-40"
                    >
                      برمجة مقابلة
                    </button>
                  )}
                </li>
              );
            })}
            {group.others.map((f) => (
              <li key={`${f.target.kind}-${f.target.id}-${f.ruleId}`} className="py-1.5">
                <div className="font-semibold text-slate-800">{f.target.labelAr}</div>
                <div className="text-slate-600">{f.whyAr}</div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
