import React from 'react';
import {
  ORIENTATION_STATION_AR,
  type OrientationGroupStation,
  type OrientationPartData,
  type OrientationStudentStation,
  PLACEMENT_OUTCOME_AR,
  PRE_ORIENTATION_STATUS_AR,
  type PreOrientationStudentStatus,
} from '@oriachad/shared';
import { formatAverageAr } from '@/lib/dashboard-format';
import { CardDiagnosesBlock } from './CardDiagnosesBlock';

const STATUS_ORDER: PreOrientationStudentStatus[] = [
  'CANDIDATE',
  'INCOMPLETE',
  'NO_WISHES',
  'NO_STREAM_WISH',
  'EXPECTED_REPEAT',
  'EXPECTED_LEAVE',
];

function StudentStation({ s }: { s: OrientationStudentStation }) {
  return (
    <div className="space-y-2 rounded-lg border border-border p-3 text-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">{ORIENTATION_STATION_AR[s.station]}</h4>
        <span className="text-xs text-muted-foreground">
          {PRE_ORIENTATION_STATUS_AR[s.status]}
          {s.statusOverridden && ' (معدّلة)'} · المعدل {formatAverageAr(s.generalAverage)}
        </span>
      </div>
      {s.wishes.length > 0 && (
        <ol className="space-y-0.5 text-xs">
          {s.wishes.map((w) => (
            <li key={w.rank}>
              {w.rank}. {w.optionNameAr} — ملمح {formatAverageAr(w.profileAverage)}
              {w.satisfied === true ? ' ✓' : w.satisfied === false ? ' ✗' : ''}
            </li>
          ))}
        </ol>
      )}
      <p className="text-xs">
        <span className="font-medium">الاقتراح:</span> {s.proposedOptionNameAr ?? 'بلا اقتراح'}
        {s.proposedByOverride && ' (تعديل المستشار)'}
        {s.outsideWishes && ' — خارج الرغبات'}
      </p>
      {s.proposalWhyAr && <p className="text-xs text-muted-foreground">{s.proposalWhyAr}</p>}
      <p className="text-xs">
        <span className="font-medium">التوزيع:</span> {s.placedOptionNameAr ?? PLACEMENT_OUTCOME_AR[s.placementOutcome]}
        {s.grantedWishRank > 0 && ` (الرغبة ${s.grantedWishRank})`}
        {s.placedByOverride && ' (تعديل المستشار)'}
      </p>
      <CardDiagnosesBlock diagnoses={s.diagnoses} />
    </div>
  );
}

function GroupStation({ g }: { g: OrientationGroupStation }) {
  return (
    <div className="space-y-2 rounded-lg border border-border p-3 text-start">
      <h4 className="text-sm font-semibold">{ORIENTATION_STATION_AR[g.station]}</h4>
      <p className="text-xs text-muted-foreground">
        {g.total} تلميذًا · {g.placed} موجّهًا · {g.waiting} في الانتظار
      </p>
      <ul className="flex flex-wrap gap-1.5 text-xs">
        {STATUS_ORDER.filter((k) => (g.byStatus?.[k] ?? 0) > 0).map((k) => (
          <li key={k} className="rounded-full bg-muted px-2 py-0.5">
            {PRE_ORIENTATION_STATUS_AR[k]}: {g.byStatus[k]}
          </li>
        ))}
      </ul>
      {g.byPlacedOption.length > 0 && (
        <table className="w-full text-xs">
          <caption className="sr-only">الموجّهون حسب الشعبة</caption>
          <tbody>
            {g.byPlacedOption.map((o) => (
              <tr key={o.nameAr} className="border-t border-border">
                <th scope="row" className="py-1 text-start font-normal">
                  {o.nameAr}
                </th>
                <td className="py-1 text-end tabular-nums">{o.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <CardDiagnosesBlock diagnoses={g.diagnoses} />
    </div>
  );
}

/** Renders the ORIENTATION card part: the latest finalized ف1 / ف2 per student or per group. */
export function renderOrientationPart(data: unknown): React.ReactNode {
  if (!data || typeof data !== 'object') return null;
  const d = data as OrientationPartData;
  if (!Array.isArray(d.stations) || d.stations.length === 0) {
    return <div className="py-6 text-center text-xs text-muted-foreground">لا توجد نتيجة توجيه مسبق معتمدة.</div>;
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {d.kind === 'STUDENT'
        ? d.stations.map((s) => <StudentStation key={s.station} s={s} />)
        : d.stations.map((g) => <GroupStation key={g.station} g={g} />)}
    </div>
  );
}
