import { STATION_AR } from './labels';
import { parseRowKey } from './rows';
import type { OrganizationResult, OrganizationStation, RowCounts } from './types';

export interface OrganizationDocMeta {
  wilayaAr: string;
  establishmentNameAr: string;
  nextSchoolYearLabel: string;
  station: OrganizationStation;
  savedAt: string;
  adviserNameAr: string;
}

export interface OrganizationMinutesView {
  meta: OrganizationDocMeta;
  stationLabelAr: string;
  rows: Array<{
    key: string;
    levelCode: string;
    labelAr: string;
    counts: RowCounts;
    groupsNeeded: number;
    approvedGroups: number;
    averagePerGroup: number | null;
    difference: number;
    proposedNew: number;
    keptNew: number;
  }>;
  totals: {
    counts: RowCounts;
    groupsNeeded: number;
    approvedGroups: number;
    proposedNew: number;
    keptNew: number;
    rooms: number | null;
    roomShortfall: number;
  };
  diagnosesByLevel: Array<{
    levelCode: string;
    items: Array<{ diagnosisTitleAr: string; count: number }>;
  }>;
  overrides: Array<{
    kind: 'GROUP_REQUEST' | 'STUDENT_STATUS';
    targetAr: string;
    reasonAr: string;
  }>;
}

export interface GroupRequestView {
  meta: OrganizationDocMeta;
  stationLabelAr: string;
  subject: string;
  openingParagraphAr: string;
  rows: Array<{
    key: string;
    levelCode: string;
    labelAr: string;
    headcount: number;
    approvedGroups: number;
    capacity: number;
    seatless: number;
    keptNew: number;
    averageAfter: number | null;
    justificationAr: string;
    decisionReasonAr: string | null;
  }>;
  totals: {
    headcount: number;
    approvedGroups: number;
    keptNew: number;
    rooms: number | null;
    neededRooms: number;
    roomShortfall: number;
  };
  noteAr: string;
  signatures: [string, string];
}

export function buildOrganizationMinutes(
  result: OrganizationResult,
  meta: OrganizationDocMeta,
): OrganizationMinutesView {
  const rows = result.rows.map((r) => ({
    key: r.row.key,
    levelCode: r.row.levelCode,
    labelAr: r.row.labelAr,
    counts: r.counts,
    groupsNeeded: r.groups.groupsNeeded,
    approvedGroups: r.groups.approvedGroups,
    averagePerGroup: r.groups.averagePerGroup,
    difference: r.groups.difference,
    proposedNew: r.groups.proposedNew,
    keptNew: r.groups.keptNew,
  }));

  const studentLevelById = new Map(
    result.students.map((s) => [s.studentId, parseRowKey(s.rowKey).levelCode]),
  );
  const rowLevelByKey = new Map(result.rows.map((r) => [r.row.key, r.row.levelCode]));
  const classLevelById = new Map(
    result.classes.map((c) => [c.classId, parseRowKey(c.rowKey).levelCode]),
  );

  const diagMap = new Map<string, Map<string, number>>();
  for (const f of result.findings) {
    let levelCode: string | undefined;
    if (f.target.kind === 'LEVEL') levelCode = String(f.target.id);
    else if (f.target.kind === 'STREAM') levelCode = rowLevelByKey.get(String(f.target.id));
    else if (f.target.kind === 'CLASS') levelCode = classLevelById.get(Number(f.target.id));
    else if (f.target.kind === 'STUDENT') levelCode = studentLevelById.get(Number(f.target.id));

    if (!levelCode) continue;
    const perLevel = diagMap.get(levelCode) ?? new Map<string, number>();
    perLevel.set(f.diagnosis.titleAr, (perLevel.get(f.diagnosis.titleAr) ?? 0) + 1);
    diagMap.set(levelCode, perLevel);
  }

  const diagnosesByLevel = [...diagMap.entries()].map(([levelCode, itemsMap]) => ({
    levelCode,
    items: [...itemsMap.entries()].map(([diagnosisTitleAr, count]) => ({
      diagnosisTitleAr,
      count,
    })),
  }));

  const overrides: OrganizationMinutesView['overrides'] = [];
  for (const r of result.rows) {
    if (r.groups.decision === 'MODIFIED' || r.groups.decision === 'REJECTED') {
      overrides.push({
        kind: 'GROUP_REQUEST',
        targetAr: r.row.labelAr,
        reasonAr: r.groups.decisionReasonAr ?? '',
      });
    }
  }

  return {
    meta,
    stationLabelAr: STATION_AR[meta.station],
    rows,
    totals: {
      counts: result.establishment.counts,
      groupsNeeded: result.establishment.groupsNeeded,
      approvedGroups: result.establishment.approvedGroups,
      proposedNew: result.establishment.proposedNew,
      keptNew: result.establishment.keptNew,
      rooms: result.establishment.rooms,
      roomShortfall: result.establishment.roomShortfall,
    },
    diagnosesByLevel,
    overrides,
  };
}

export function buildGroupRequest(
  result: OrganizationResult,
  meta: OrganizationDocMeta,
): GroupRequestView | null {
  const shortfallRows = result.rows.filter((r) => r.groups.keptNew > 0);
  if (shortfallRows.length === 0) return null;

  const stationPhrase =
    meta.station === 'T1' ? 'نتائج الفصل الأول' : 'نتائج الفصلين الأول والثاني';

  return {
    meta,
    stationLabelAr: STATION_AR[meta.station],
    subject: `طلب فتح أفواج تربوية إضافية بعنوان السنة الدراسية ${meta.nextSchoolYearLabel}`,
    openingParagraphAr: `بناءً على ${stationPhrase} ودراسة التنظيم التربوي، يتبين أن الأفواج المعتمدة لا تكفي لاستقبال التلاميذ المتوقعين للسنة الدراسية ${meta.nextSchoolYearLabel}، وعليه نلتمس منكم التكرم بالموافقة على فتح الأفواج الإضافية المبينة في الجدول أدناه:`,
    rows: shortfallRows.map((r) => ({
      key: r.row.key,
      levelCode: r.row.levelCode,
      labelAr: r.row.labelAr,
      headcount: r.counts.headcount,
      approvedGroups: r.groups.approvedGroups,
      capacity: r.groups.approvedGroups * r.groups.effectiveMax,
      seatless: r.groups.seatless,
      keptNew: r.groups.keptNew,
      averageAfter: r.groups.averageAfter,
      justificationAr: r.shortfallWhyAr ?? r.whyAr,
      decisionReasonAr: r.groups.decision === 'MODIFIED' ? r.groups.decisionReasonAr : null,
    })),
    totals: {
      headcount: result.establishment.counts.headcount,
      approvedGroups: result.establishment.approvedGroups,
      keptNew: result.establishment.keptNew,
      rooms: result.establishment.rooms,
      neededRooms: result.establishment.approvedGroups + result.establishment.keptNew,
      roomShortfall: result.establishment.roomShortfall,
    },
    noteAr: '',
    signatures: ['مستشار التوجيه', 'مدير المؤسسة'],
  };
}
