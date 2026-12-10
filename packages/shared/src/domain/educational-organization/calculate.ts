import { groupFindingsByDiagnosis } from '../findings';
import { resolveDefaults } from './defaults';
import { computeRowGroups, roomShortfall } from './groups';
import { STATION_SHORT_AR } from './labels';
import { projectOrganization } from './project';
import { evaluateOrganizationRules } from './rules';
import type {
  OrganizationInput,
  OrganizationResult,
  OrganizationRowResult,
  RowCounts,
  RowKey,
} from './types';
import { rowWhyAr, shortfallWhyAr, studentWhyAr } from './why';

function emptyCounts(): RowCounts {
  return {
    registered: 0,
    pass: 0,
    repeat: 0,
    leave: 0,
    unknown: 0,
    leavingWithPass: 0,
    fromBelow: 0,
    arrivals: 0,
    transfersOut: 0,
    headcount: 0,
  };
}

function addCounts(a: RowCounts, b: RowCounts): RowCounts {
  return {
    registered: a.registered + b.registered,
    pass: a.pass + b.pass,
    repeat: a.repeat + b.repeat,
    leave: a.leave + b.leave,
    unknown: a.unknown + b.unknown,
    leavingWithPass: a.leavingWithPass + b.leavingWithPass,
    fromBelow: a.fromBelow + b.fromBelow,
    arrivals: a.arrivals + b.arrivals,
    transfersOut: a.transfersOut + b.transfersOut,
    headcount: a.headcount + b.headcount,
  };
}

export function calculateOrganization(input: OrganizationInput): OrganizationResult {
  const defaults = resolveDefaults(input);
  const projected = projectOrganization(input, defaults);

  const cellOverrides = new Map<RowKey, { headcount?: number; groupsNeeded?: number }>();
  const groupDecisions = new Map<
    RowKey,
    { decision: 'MODIFIED' | 'REJECTED'; value: number | null; reasonAr: string }
  >();
  for (const ov of input.overrides) {
    if (ov.kind === 'CELL') {
      const entry = cellOverrides.get(ov.rowKey) ?? {};
      entry[ov.field] = ov.value;
      cellOverrides.set(ov.rowKey, entry);
    } else if (ov.kind === 'GROUP_REQUEST') {
      groupDecisions.set(ov.rowKey, {
        decision: ov.decision,
        value: ov.value,
        reasonAr: ov.reasonAr,
      });
    }
  }

  const rowLabelByKey = new Map(input.rows.map((r) => [r.key, r.labelAr]));
  const flowsInByTarget = new Map<
    RowKey,
    Array<{ fromLabelAr: string; passers: number; ratePct: number; count: number }>
  >();
  for (const f of projected.flows) {
    const fromLabelAr = rowLabelByKey.get(f.from) ?? f.from;
    for (const t of f.to) {
      if (t.count === 0 && t.ratePct === 0) continue;
      const list = flowsInByTarget.get(t.key) ?? [];
      list.push({
        fromLabelAr,
        passers: f.passers,
        ratePct: t.ratePct,
        count: t.count,
      });
      flowsInByTarget.set(t.key, list);
    }
  }

  const rowResults: OrganizationRowResult[] = [];
  for (const row of input.rows) {
    const eff = defaults.rows[row.key]!;
    const counts = projected.counts[row.key] ?? emptyCounts();
    const cellOv = cellOverrides.get(row.key);
    const groups = computeRowGroups({
      headcount: counts.headcount,
      maxPerGroup: eff.maxPerGroup,
      tolerance: input.settings.general.overcrowdingTolerance,
      minGroupSize: input.settings.general.minGroupSize,
      currentGroups: eff.currentGroups,
      approvedGroups: eff.approvedGroups,
      cellGroupsOverride: cellOv?.groupsNeeded ?? null,
      decision: groupDecisions.get(row.key) ?? null,
    });

    const rowResult: OrganizationRowResult = {
      row,
      open: eff.open,
      counts,
      groups,
      whyAr: rowWhyAr({
        row,
        counts,
        groups,
        flowsIn: flowsInByTarget.get(row.key) ?? [],
      }),
      shortfallWhyAr: shortfallWhyAr({ row, counts, groups }),
      sources: eff.sources,
      cellOverridden: cellOv !== undefined,
    };
    rowResults.push(rowResult);
  }

  // Student why lines
  const stationAr = STATION_SHORT_AR[input.station];
  const students = projected.students.map((s) => {
    const eff = defaults.rows[s.rowKey]!;
    return {
      ...s,
      whyAr: studentWhyAr({
        stationAr,
        average: s.average,
        admissionAverage: eff.admissionAverage,
        age: s.age,
        maxAge: eff.maxAge ?? 99,
        repeatCount: s.repeatCount,
        maxRepeats: eff.maxRepeats,
        status: s.status,
      }),
    };
  });

  // Classes aggregate
  const studentsByClass = new Map<number, typeof students>();
  for (const s of students) {
    const list = studentsByClass.get(s.classId) ?? [];
    list.push(s);
    studentsByClass.set(s.classId, list);
  }
  const classes: OrganizationResult['classes'] = input.classes.map((c) => {
    const clsStudents = studentsByClass.get(c.id) ?? [];
    let pass = 0;
    let repeat = 0;
    let leave = 0;
    let unknown = 0;
    let passSum = 0;
    let passWithAvg = 0;
    for (const s of clsStudents) {
      if (s.status === 'PASS') {
        pass++;
        if (s.average !== null) {
          passSum += s.average;
          passWithAvg++;
        }
      } else if (s.status === 'REPEAT') repeat++;
      else if (s.status === 'LEAVE') leave++;
      else unknown++;
    }
    return {
      classId: c.id,
      code: c.code,
      rowKey: c.rowKey,
      counts: {
        registered: clsStudents.length,
        pass,
        repeat,
        leave,
        unknown,
      },
      passersAverage: passWithAvg > 0 ? Number((passSum / passWithAvg).toFixed(2)) : null,
    };
  });

  // Levels aggregate
  const levelOrderMap = new Map<string, number>();
  const rowsByLevel = new Map<string, OrganizationRowResult[]>();
  for (const r of rowResults) {
    levelOrderMap.set(r.row.levelCode, r.row.levelOrder);
    const list = rowsByLevel.get(r.row.levelCode) ?? [];
    list.push(r);
    rowsByLevel.set(r.row.levelCode, list);
  }
  const levels: OrganizationResult['levels'] = [...rowsByLevel.entries()]
    .sort((a, b) => (levelOrderMap.get(a[0]) ?? 0) - (levelOrderMap.get(b[0]) ?? 0))
    .map(([levelCode, lvlRows]) => ({
      levelCode,
      counts: lvlRows.reduce((acc, r) => addCounts(acc, r.counts), emptyCounts()),
      groups: {
        groupsNeeded: lvlRows.reduce((s, r) => s + r.groups.groupsNeeded, 0),
        currentGroups: lvlRows.reduce((s, r) => s + r.groups.currentGroups, 0),
        approvedGroups: lvlRows.reduce((s, r) => s + r.groups.approvedGroups, 0),
        proposedNew: lvlRows.reduce((s, r) => s + r.groups.proposedNew, 0),
        keptNew: lvlRows.reduce((s, r) => s + r.groups.keptNew, 0),
      },
    }));

  // Establishment aggregate
  const estCounts = rowResults.reduce((acc, r) => addCounts(acc, r.counts), emptyCounts());
  const estGroupsNeeded = rowResults.reduce((s, r) => s + r.groups.groupsNeeded, 0);
  const estApproved = rowResults.reduce((s, r) => s + r.groups.approvedGroups, 0);
  const estProposed = rowResults.reduce((s, r) => s + r.groups.proposedNew, 0);
  const estKept = rowResults.reduce((s, r) => s + r.groups.keptNew, 0);
  const rooms = input.settings.general.rooms;

  // Rules evaluation
  const subjectsByStudent: Record<number, Record<string, number | null>> = {};
  for (const st of input.students) {
    if (st.status === 'ACTIVE') {
      subjectsByStudent[st.id] = st.subjects;
    }
  }
  const admissionByRow: Record<RowKey, number> = {};
  const maxAgeByRow: Record<RowKey, number | null> = {};
  for (const row of input.rows) {
    const eff = defaults.rows[row.key]!;
    admissionByRow[row.key] = eff.admissionAverage;
    maxAgeByRow[row.key] = eff.maxAge;
  }

  const { findings, proposedGroups } = evaluateOrganizationRules({
    rules: input.rules,
    students,
    rows: rowResults,
    classes,
    subjectsByStudent,
    admissionByRow,
    maxAgeByRow,
    names: input.subjectNamesAr,
  });

  return {
    station: input.station,
    rows: rowResults,
    levels,
    classes,
    students,
    flows: projected.flows,
    establishment: {
      counts: estCounts,
      groupsNeeded: estGroupsNeeded,
      approvedGroups: estApproved,
      proposedNew: estProposed,
      keptNew: estKept,
      rooms,
      roomShortfall: roomShortfall({
        rooms,
        approvedTotal: estApproved,
        keptNewTotal: estKept,
      }),
    },
    findings,
    byDiagnosis: groupFindingsByDiagnosis(findings),
    proposedGroups,
  };
}
