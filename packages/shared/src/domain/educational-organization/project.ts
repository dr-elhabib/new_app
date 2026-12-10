import { ageReferenceDateForSchoolYear, computeAgeAtReferenceDate } from '../calendar';
import { apportion } from './apportion';
import { applyExamPassRate, classifyPromotion, spreadUnknown } from './classify';
import { rowKey as makeRowKey } from './rows';
import { nextLevelCode } from './transitions';
import type {
  OrganizationDefaults,
  OrganizationInput,
  OrganizationResult,
  OrganizationStudentLine,
  RowCounts,
  RowKey,
} from './types';

export function projectOrganization(
  input: OrganizationInput,
  defaults: OrganizationDefaults,
): {
  counts: Record<RowKey, RowCounts>;
  students: OrganizationStudentLine[];
  flows: OrganizationResult['flows'];
} {
  const referenceDate = ageReferenceDateForSchoolYear(input.schoolYearStartYear);

  const studentOverrides = new Map<number, 'PASS' | 'REPEAT' | 'LEAVE'>();
  const headcountOverrides = new Map<RowKey, number>();
  for (const ov of input.overrides) {
    if (ov.kind === 'STUDENT_STATUS') {
      studentOverrides.set(ov.studentId, ov.status);
    } else if (ov.kind === 'CELL' && ov.field === 'headcount') {
      headcountOverrides.set(ov.rowKey, ov.value);
    }
  }

  const activeStudents = input.students.filter((s) => s.status === 'ACTIVE');
  const studentsByRow = new Map<RowKey, typeof activeStudents>();
  for (const s of activeStudents) {
    const list = studentsByRow.get(s.rowKey) ?? [];
    list.push(s);
    studentsByRow.set(s.rowKey, list);
  }

  const students: OrganizationStudentLine[] = [];
  const fromBelowByRow = new Map<RowKey, number>();

  // Entry level feeders
  if (input.schoolType === 'MIDDLE') {
    const entryRow = input.rows.find((r) => r.isEntryLevel);
    if (entryRow) {
      const feederTotal = input.settings.feeders.reduce(
        (sum, f) => sum + Math.round(f.expectedPass * ((f.enrolHerePct ?? 100) / 100)),
        0,
      );
      fromBelowByRow.set(entryRow.key, feederTotal);
    }
  } else {
    const toST = input.settings.feeders.reduce((sum, f) => sum + (f.toST ?? 0), 0);
    const toL = input.settings.feeders.reduce((sum, f) => sum + (f.toL ?? 0), 0);
    fromBelowByRow.set('1AS|ST|', toST);
    fromBelowByRow.set('1AS|L|', toL);
  }

  const counts: Record<RowKey, RowCounts> = {};
  const flows: OrganizationResult['flows'] = [];
  const rowByKey = new Map(input.rows.map((r) => [r.key, r]));
  const sortedRows = [...input.rows].sort(
    (a, b) => a.levelOrder - b.levelOrder || a.order - b.order,
  );

  for (const row of sortedRows) {
    const eff = defaults.rows[row.key]!;
    const rowStudents = studentsByRow.get(row.key) ?? [];

    // Group by classId to spread UNKNOWN per class
    const byClass = new Map<number, typeof rowStudents>();
    for (const s of rowStudents) {
      const list = byClass.get(s.classId) ?? [];
      list.push(s);
      byClass.set(s.classId, list);
    }

    let rawUnknown = 0;
    let spreadPass = 0;
    let spreadRepeat = 0;
    let spreadLeave = 0;

    for (const classStudents of byClass.values()) {
      let cPass = 0;
      let cRepeat = 0;
      let cLeave = 0;
      let cUnknown = 0;

      for (const s of classStudents) {
        const age = computeAgeAtReferenceDate(s.birthDate, referenceDate);
        const ov = studentOverrides.get(s.id);
        const status =
          ov ??
          classifyPromotion({
            average: s.average,
            ageAtReference: age,
            repeatCount: s.repeatCount,
            rule: {
              admissionAverage: eff.admissionAverage,
              maxAge: eff.maxAge ?? 99,
              maxRepeats: eff.maxRepeats,
            },
          });

        students.push({
          studentId: s.id,
          nameAr: s.nameAr,
          classId: s.classId,
          classCode: s.classCode,
          rowKey: row.key,
          average: s.average,
          age,
          repeatCount: s.repeatCount,
          status,
          statusOverridden: ov !== undefined,
          whyAr: '',
        });

        if (status === 'PASS') cPass++;
        else if (status === 'REPEAT') cRepeat++;
        else if (status === 'LEAVE') cLeave++;
        else cUnknown++;
      }

      rawUnknown += cUnknown;
      const spread = spreadUnknown({
        pass: cPass,
        repeat: cRepeat,
        leave: cLeave,
        unknown: cUnknown,
      });
      spreadPass += spread.pass;
      spreadRepeat += spread.repeat;
      spreadLeave += spread.leave;
    }

    if (eff.expectedExamPassRate !== null) {
      const adjusted = applyExamPassRate(
        { pass: spreadPass, repeat: spreadRepeat, leave: spreadLeave },
        eff.expectedExamPassRate,
      );
      spreadPass = adjusted.pass;
      spreadRepeat = adjusted.repeat;
      spreadLeave = adjusted.leave;
    }

    const registered = rowStudents.length;
    const leavingWithPass = row.isTopLevel ? spreadPass : 0;

    if (!row.isTopLevel) {
      if (input.schoolType === 'MIDDLE') {
        const nextLvl = nextLevelCode(row.levelCode);
        if (nextLvl) {
          const targetKey = makeRowKey(nextLvl, null, null);
          const targetEff = defaults.rows[targetKey];
          if (targetEff?.open) {
            fromBelowByRow.set(targetKey, (fromBelowByRow.get(targetKey) ?? 0) + spreadPass);
          }
        }
      } else {
        const flowEntries = defaults.flows[row.key] ?? [];
        const weights = flowEntries.map((f) => f.ratePct ?? 0);
        const distributed = apportion(spreadPass, weights);
        flows.push({
          from: row.key,
          passers: spreadPass,
          to: flowEntries.map((f, i) => {
            const count = distributed[i] ?? 0;
            const targetRow = rowByKey.get(f.to);
            const targetEff = defaults.rows[f.to];
            if (targetRow && targetEff?.open) {
              fromBelowByRow.set(f.to, (fromBelowByRow.get(f.to) ?? 0) + count);
            }
            return {
              key: f.to,
              ratePct: f.ratePct ?? 0,
              count,
              source: f.source,
            };
          }),
        });
      }
    }

    const fromBelow = eff.open ? (fromBelowByRow.get(row.key) ?? 0) : 0;
    const arrivals = eff.open ? eff.expectedIncoming : 0;
    const transfersOut = eff.open ? eff.expectedOutgoing : 0;
    const computedHeadcount = eff.open
      ? Math.max(0, spreadRepeat + fromBelow + arrivals - transfersOut)
      : 0;
    const headcount = headcountOverrides.get(row.key) ?? computedHeadcount;

    counts[row.key] = {
      registered,
      pass: spreadPass,
      repeat: spreadRepeat,
      leave: spreadLeave,
      unknown: rawUnknown,
      leavingWithPass,
      fromBelow,
      arrivals,
      transfersOut,
      headcount,
    };
  }

  return { counts, students, flows };
}
