import React from 'react';
import { type OrganizationPartData, STATION_AR } from '@oriachad/shared';
import { CardDiagnosesBlock } from './CardDiagnosesBlock';
import { StatTile } from './StatTile';

export function renderOrganizationPart(data: unknown): React.ReactNode {
  if (!data || typeof data !== 'object' || !('kind' in data) || !('stations' in data)) {
    return (
      <div className="py-4 text-center text-xs text-muted-foreground">
        لا توجد بيانات للتنظيم التربوي.
      </div>
    );
  }

  const typed = data as OrganizationPartData;
  if (!Array.isArray(typed.stations) || typed.stations.length === 0) {
    return (
      <div className="py-4 text-center text-xs text-muted-foreground">
        لا توجد بيانات للتنظيم التربوي.
      </div>
    );
  }

  if (typed.kind === 'STUDENT') {
    return (
      <div className="space-y-3">
        {typed.stations.map((st) => (
          <div key={st.station} className="space-y-2 rounded-lg border border-border p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold">{STATION_AR[st.station]}</span>
              <span className="font-semibold text-slate-800">{st.statusAr}</span>
            </div>
            <p className="text-slate-600">{st.whyAr}</p>
            {st.statusOverridden && (
              <span className="inline-block rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
                تعديل يدوي
              </span>
            )}
            <CardDiagnosesBlock diagnoses={st.diagnoses} />
          </div>
        ))}
      </div>
    );
  }

  if (typed.kind === 'CLASS') {
    return (
      <div className="space-y-3">
        {typed.stations.map((st) => (
          <div key={st.station} className="space-y-2 rounded-lg border border-border p-3 text-xs">
            <div className="font-bold">{STATION_AR[st.station]}</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <StatTile label="المسجلون" value={String(st.registered)} />
              <StatTile label="ناجح" value={`${st.pass} (${st.passRate ?? '—'}٪)`} />
              <StatTile label="معيد" value={`${st.repeat} (${st.repeatRate ?? '—'}٪)`} />
              <StatTile label="متسرب" value={`${st.leave} (${st.leaveRate ?? '—'}٪)`} />
            </div>
            <CardDiagnosesBlock diagnoses={st.diagnoses} />
          </div>
        ))}
      </div>
    );
  }

  if (typed.kind === 'LEVEL' || typed.kind === 'STREAM') {
    return (
      <div className="space-y-3">
        {typed.stations.map((st) => (
          <div key={st.station} className="space-y-2 rounded-lg border border-border p-3 text-xs">
            <div className="font-bold">{STATION_AR[st.station]}</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <StatTile label="التعداد المتوقع" value={String(st.headcount)} />
              <StatTile label="الأفواج اللازمة" value={String(st.groupsNeeded)} />
              <StatTile label="الأفواج المعتمدة" value={String(st.approvedGroups)} />
              <StatTile label="أفواج جديدة مقترحة" value={String(st.keptNew)} accent={st.keptNew > 0} />
            </div>
            <CardDiagnosesBlock diagnoses={st.diagnoses} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {typed.stations.map((st) => (
        <div key={st.station} className="space-y-2 rounded-lg border border-border p-3 text-xs">
          <div className="font-bold">{STATION_AR[st.station]}</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <StatTile label="التعداد المتوقع" value={String(st.headcount)} />
            <StatTile label="الأفواج اللازمة" value={String(st.groupsNeeded)} />
            <StatTile label="الأفواج المعتمدة" value={String(st.approvedGroups)} />
            <StatTile label="أفواج جديدة مقترحة" value={String(st.keptNew)} accent={st.keptNew > 0} />
          </div>
        </div>
      ))}
    </div>
  );
}
