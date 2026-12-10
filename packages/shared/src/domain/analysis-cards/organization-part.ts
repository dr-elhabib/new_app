import type {
  CardComputeInput,
  CardDiagnosisItem,
  CardPart,
  CardPartProducer,
  OrganizationClassStation,
  OrganizationEstablishmentStation,
  OrganizationLevelStation,
  OrganizationPartData,
  OrganizationStreamStation,
  OrganizationStudentStation,
  PartsByEntity,
} from '../../schemas/analysis-cards';
import { PROMOTION_STATUS_AR } from '../educational-organization/labels';
import { parseRowKey } from '../educational-organization/rows';
import type { OrganizationResult, OrganizationStation } from '../educational-organization/types';

const STATION_ORDER: readonly OrganizationStation[] = ['T1T2', 'T1'];

function pct(part: number, total: number): number | null {
  return total > 0 ? Number(((part / total) * 100).toFixed(1)) : null;
}

function diagnosesFor(
  result: OrganizationResult,
  kind: string,
  id: number | string,
): CardDiagnosisItem[] {
  return result.findings
    .filter((f) => f.target.kind === kind && f.target.id === id)
    .map((f) => ({ diagnosisTitleAr: f.diagnosis.titleAr, whyAr: f.whyAr }));
}

function makePart(data: OrganizationPartData): CardPart {
  return {
    key: 'EDUCATIONAL_ORGANIZATION',
    titleAr: 'التنظيم التربوي',
    order: 6,
    data,
  };
}

export const organizationPart: CardPartProducer = {
  key: 'EDUCATIONAL_ORGANIZATION',
  titleAr: 'التنظيم التربوي',
  scopes: ['STUDENT', 'CLASS', 'LEVEL', 'STREAM', 'ESTABLISHMENT'],
  order: 6,
  produce(input: CardComputeInput): PartsByEntity {
    const org = input.organization;
    if (!org) return {};

    const savedStations = STATION_ORDER.filter((st) => org[st] !== undefined);
    if (savedStations.length === 0) return {};

    // Map classId -> levelId / streamId from input.classes
    const classMap = new Map(input.classes.map((c) => [c.id, c]));

    const studentsOut: Record<number, CardPart> = {};
    const classesOut: Record<number, CardPart> = {};
    const levelsOut: Record<number, CardPart> = {};
    const streamsOut: Record<number, CardPart> = {};

    const studentStations = new Map<number, OrganizationStudentStation[]>();
    const classStations = new Map<number, OrganizationClassStation[]>();
    const levelStations = new Map<number, OrganizationLevelStation[]>();
    const streamStations = new Map<number, OrganizationStreamStation[]>();
    const estStations: OrganizationEstablishmentStation[] = [];

    for (const station of savedStations) {
      const res = org[station]!;

      // Students
      for (const st of res.students) {
        const list = studentStations.get(st.studentId) ?? [];
        list.push({
          station,
          status: st.status,
          statusAr: PROMOTION_STATUS_AR[st.status],
          statusOverridden: st.statusOverridden,
          average: st.average,
          whyAr: st.whyAr,
          diagnoses: diagnosesFor(res, 'STUDENT', st.studentId),
        });
        studentStations.set(st.studentId, list);
      }

      // Classes + collect levelCode->levelId and streamCode->streamId mappings
      const levelIdByCode = new Map<string, number>();
      const streamIdByCode = new Map<string, number>();

      for (const cls of res.classes) {
        const meta = classMap.get(cls.classId);
        const parsed = parseRowKey(cls.rowKey);
        if (meta) {
          levelIdByCode.set(parsed.levelCode, meta.levelId);
          if (meta.streamId !== null && parsed.streamCode) {
            streamIdByCode.set(parsed.streamCode, meta.streamId);
          }
        }

        const reg = cls.counts.registered;
        const list = classStations.get(cls.classId) ?? [];
        list.push({
          station,
          registered: reg,
          pass: cls.counts.pass,
          repeat: cls.counts.repeat,
          leave: cls.counts.leave,
          unknown: cls.counts.unknown,
          passRate: pct(cls.counts.pass, reg),
          repeatRate: pct(cls.counts.repeat, reg),
          leaveRate: pct(cls.counts.leave, reg),
          passersAverage: cls.passersAverage,
          diagnoses: diagnosesFor(res, 'CLASS', cls.classId),
        });
        classStations.set(cls.classId, list);
      }

      // Levels
      for (const lvl of res.levels) {
        const levelId = levelIdByCode.get(lvl.levelCode);
        if (levelId === undefined) continue;
        const totalGroups = lvl.groups.groupsNeeded;
        const list = levelStations.get(levelId) ?? [];
        list.push({
          station,
          headcount: lvl.counts.headcount,
          groupsNeeded: totalGroups,
          approvedGroups: lvl.groups.approvedGroups,
          averagePerGroup:
            lvl.counts.headcount > 0 && totalGroups > 0
              ? Number((lvl.counts.headcount / totalGroups).toFixed(1))
              : null,
          difference: totalGroups - lvl.groups.approvedGroups,
          proposedNew: lvl.groups.proposedNew,
          keptNew: lvl.groups.keptNew,
          diagnoses: diagnosesFor(res, 'LEVEL', lvl.levelCode),
        });
        levelStations.set(levelId, list);
      }

      // Streams (roll up specialty rows into their streamId)
      const rowsByStreamId = new Map<number, typeof res.rows>();
      for (const r of res.rows) {
        if (!r.row.streamCode) continue;
        const streamId = streamIdByCode.get(r.row.streamCode);
        if (streamId === undefined) continue;
        const list = rowsByStreamId.get(streamId) ?? [];
        list.push(r);
        rowsByStreamId.set(streamId, list);
      }

      for (const [streamId, sRows] of rowsByStreamId.entries()) {
        const headcount = sRows.reduce((s, r) => s + r.counts.headcount, 0);
        const groupsNeeded = sRows.reduce((s, r) => s + r.groups.groupsNeeded, 0);
        const approvedGroups = sRows.reduce((s, r) => s + r.groups.approvedGroups, 0);
        const proposedNew = sRows.reduce((s, r) => s + r.groups.proposedNew, 0);
        const keptNew = sRows.reduce((s, r) => s + r.groups.keptNew, 0);
        const flowsIn = sRows.reduce((s, r) => s + r.counts.fromBelow, 0);
        const rowKeySet = new Set(sRows.map((r) => r.row.key));
        const flowsOut = res.flows
          .filter((f) => rowKeySet.has(f.from))
          .reduce((s, f) => s + f.passers, 0);

        const diagnoses = sRows.flatMap((r) => diagnosesFor(res, 'STREAM', r.row.key));
        const list = streamStations.get(streamId) ?? [];
        list.push({
          station,
          headcount,
          groupsNeeded,
          approvedGroups,
          averagePerGroup:
            headcount > 0 && groupsNeeded > 0
              ? Number((headcount / groupsNeeded).toFixed(1))
              : null,
          difference: groupsNeeded - approvedGroups,
          proposedNew,
          keptNew,
          flowsIn,
          flowsOut,
          diagnoses,
        });
        streamStations.set(streamId, list);
      }

      // Establishment
      const est = res.establishment;
      estStations.push({
        station,
        registered: est.counts.registered,
        headcount: est.counts.headcount,
        groupsNeeded: est.groupsNeeded,
        approvedGroups: est.approvedGroups,
        proposedNew: est.proposedNew,
        keptNew: est.keptNew,
        rooms: est.rooms,
        roomShortfall: est.roomShortfall,
        warningsCount: res.findings.length,
      });
    }

    for (const [id, stations] of studentStations) {
      studentsOut[id] = makePart({ kind: 'STUDENT', stations });
    }
    for (const [id, stations] of classStations) {
      classesOut[id] = makePart({ kind: 'CLASS', stations });
    }
    for (const [id, stations] of levelStations) {
      levelsOut[id] = makePart({ kind: 'LEVEL', stations });
    }
    for (const [id, stations] of streamStations) {
      streamsOut[id] = makePart({ kind: 'STREAM', stations });
    }

    return {
      students: studentsOut,
      classes: classesOut,
      levels: levelsOut,
      streams: streamsOut,
      establishment: makePart({ kind: 'ESTABLISHMENT', stations: estStations }),
    };
  },
};
