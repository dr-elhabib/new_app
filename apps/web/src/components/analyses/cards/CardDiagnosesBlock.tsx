import React from 'react';
import type { CardDiagnosisItem } from '@oriachad/shared';

/** Renders the «التشخيص» section inside an analysis card part. */
export function CardDiagnosesBlock({ diagnoses = [] }: { diagnoses?: readonly CardDiagnosisItem[] }) {
  return (
    <div className="space-y-2.5 text-start">
      <h4 className="text-xs font-bold text-slate-800">التشخيص</h4>
      {diagnoses.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-3 py-2.5 text-xs text-slate-500">
          لا توجد تشخيصات مسجلة لهذا التحليل.
        </div>
      ) : (
        <div className="space-y-2">
          {diagnoses.map((d, idx) => (
            <div
              key={`${d.diagnosisTitleAr}-${idx}`}
              className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 sm:p-3.5 space-y-1"
            >
              <div className="font-semibold text-sm text-amber-900 dark:text-amber-200">
                {d.diagnosisTitleAr}
              </div>
              {d.whyAr && (
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {d.whyAr}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
