import type { OrganizationDiff, OrganizationResult } from './types';

export function buildOrganizationDiff(
  current: OrganizationResult,
  previous: OrganizationResult,
  againstLabelAr: string,
  againstSavedAt: string,
): OrganizationDiff {
  const prevRowByKey = new Map(previous.rows.map((r) => [r.row.key, r]));
  const rows: OrganizationDiff['rows'] = [];

  for (const currRow of current.rows) {
    const prevRow = prevRowByKey.get(currRow.row.key);
    const prevHeadcount = prevRow?.counts.headcount ?? 0;
    const prevGroups = prevRow?.groups.groupsNeeded ?? 0;
    const prevProposed = prevRow?.groups.proposedNew ?? 0;

    if (
      currRow.counts.headcount !== prevHeadcount ||
      currRow.groups.groupsNeeded !== prevGroups ||
      currRow.groups.proposedNew !== prevProposed
    ) {
      rows.push({
        key: currRow.row.key,
        labelAr: currRow.row.labelAr,
        headcount: [prevHeadcount, currRow.counts.headcount],
        groupsNeeded: [prevGroups, currRow.groups.groupsNeeded],
        proposedNew: [prevProposed, currRow.groups.proposedNew],
      });
    }
  }

  const prevStudentById = new Map(previous.students.map((s) => [s.studentId, s]));
  const studentsChanged: OrganizationDiff['studentsChanged'] = [];
  for (const currStudent of current.students) {
    const prevStudent = prevStudentById.get(currStudent.studentId);
    if (prevStudent && prevStudent.status !== currStudent.status) {
      studentsChanged.push({
        studentId: currStudent.studentId,
        nameAr: currStudent.nameAr,
        from: prevStudent.status,
        to: currStudent.status,
      });
    }
  }

  return {
    againstLabelAr,
    againstSavedAt,
    rows,
    studentsChanged,
  };
}
