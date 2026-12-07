import React from 'react';
import {
  HANDLED_STATE_LABELS,
  ORIENTATION_STATION_AR,
  type ProgressiveGroupStation,
  type ProgressivePartData,
  type ProgressiveStudentStation,
} from '@oriachad/shared';
import { formatDeltaAr, formatIsoDate } from '@/lib/dashboard-format';
import { CardDiagnosesBlock } from './CardDiagnosesBlock';

function StudentStation({ s }: { s: ProgressiveStudentStation }) {
  const finalizedDate = formatIsoDate(s.finalizedAt);
  return (
    <div className="space-y-2 rounded-lg border border-border p-3 text-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">{ORIENTATION_STATION_AR[s.station]}</h4>
        <span className="text-xs text-muted-foreground">
          تغييرات الرغبات: {s.wishChanges}
          {s.wish1ProfileDelta !== null && ` · تطور ملمح الرغبة 1: ${formatDeltaAr(s.wish1ProfileDelta)}`}
        </span>
      </div>
      <p className="text-xs">
        <span className="font-medium">الاقتراح:</span>{' '}
        {s.previousProposedOptionNameAr
          ? `${s.previousProposedOptionNameAr} ← ${s.proposedOptionNameAr ?? 'بلا اقتراح'}`
          : (s.proposedOptionNameAr ?? 'بلا اقتراح')}
      </p>
      <p className="text-xs">
        <span className="font-medium">التوزيع:</span>{' '}
        {s.previousPlacedOptionNameAr
          ? `${s.previousPlacedOptionNameAr} ← ${s.placedOptionNameAr ?? 'غير موزع'}`
          : (s.placedOptionNameAr ?? 'غير موزع')}
      </p>
      {s.findings.length > 0 && (
        <ul className="space-y-1 text-xs">
          {s.findings.map((f, idx) => (
            <li key={`${f.diagnosisTitleAr}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 rounded bg-muted/40 px-2 py-1">
              <span>
                <span className="font-medium">{f.diagnosisTitleAr}</span>
                {f.whyAr ? ` — ${f.whyAr}` : ''}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {HANDLED_STATE_LABELS[f.handled]} · حتى تاريخ الاعتماد ({finalizedDate})
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GroupStation({ g }: { g: ProgressiveGroupStation }) {
  const finalizedDate = formatIsoDate(g.finalizedAt);
  return (
    <div className="space-y-2 rounded-lg border border-border p-3 text-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">{ORIENTATION_STATION_AR[g.station]}</h4>
        <span className="text-[11px] text-muted-foreground">
          حتى تاريخ الاعتماد ({finalizedDate})
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        المقارنون: {g.compared} · تغيّر الاقتراح: {g.proposalChanged} · عولجت: {g.handledCount} · غير معالجة: {g.notHandledCount}
      </p>
      {g.byDiagnosis.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 text-xs">
          {g.byDiagnosis.map((d) => (
            <li key={d.diagnosisTitleAr} className="rounded-full bg-muted px-2 py-0.5">
              {d.diagnosisTitleAr}: {d.count}
            </li>
          ))}
        </ul>
      )}
      <CardDiagnosesBlock diagnoses={g.diagnoses} />
    </div>
  );
}

/** Renders the PROGRESSIVE card part: the latest finalized ف1 / ف2 per student or per group. */
export function renderProgressivePart(data: unknown): React.ReactNode {
  if (!data || typeof data !== 'object') return null;
  const d = data as ProgressivePartData;
  if (!Array.isArray(d.stations) || d.stations.length === 0) {
    return <div className="py-6 text-center text-xs text-muted-foreground">لا توجد نتيجة توجيه تدريجي معتمدة.</div>;
  }
  return (
    <div className="space-y-3">
      {d.kind === 'STUDENT'
        ? d.stations.map((s) => <StudentStation key={s.station} s={s} />)
        : d.stations.map((g) => <GroupStation key={g.station} g={g} />)}
    </div>
  );
}
