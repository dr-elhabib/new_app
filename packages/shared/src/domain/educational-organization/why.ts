import { PROMOTION_STATUS_AR, newGroupsPhraseAr } from './labels';
import type { OrganizationRow, PromotionStatus, RowCounts, RowGroups } from './types';

function formatNum(n: number): string {
  return Number.isInteger(n) ? String(n) : Number(n.toFixed(2)).toString();
}

export function studentWhyAr(s: {
  stationAr: string;
  average: number | null;
  admissionAverage: number;
  age: number;
  maxAge: number;
  repeatCount: number;
  maxRepeats: number;
  status: PromotionStatus;
}): string {
  if (s.average === null) {
    return `لا يوجد معدل ${s.stationAr} → ${PROMOTION_STATUS_AR[s.status]}`;
  }
  const avgCmp =
    s.average >= s.admissionAverage
      ? `${formatNum(s.average)} ≥ ${formatNum(s.admissionAverage)}`
      : `${formatNum(s.average)} < ${formatNum(s.admissionAverage)}`;
  const ageCmp = s.age <= s.maxAge ? `${s.age} ≤ ${s.maxAge}` : `${s.age} > ${s.maxAge}`;
  const repCmp =
    s.repeatCount < s.maxRepeats
      ? `${s.repeatCount} < ${s.maxRepeats}`
      : `${s.repeatCount} ≥ ${s.maxRepeats}`;

  return `معدل ${s.stationAr} = ${avgCmp} · السن ${ageCmp} · الإعادات ${repCmp} → ${PROMOTION_STATUS_AR[s.status]}`;
}

export function shortfallWhyAr(r: {
  row: OrganizationRow;
  counts: RowCounts;
  groups: RowGroups;
}): string | null {
  if (r.groups.proposedNew <= 0) return null;
  const approvedCap = r.groups.approvedGroups * r.groups.effectiveMax;
  const avgAfterStr =
    r.groups.averageAfter !== null ? Number(r.groups.averageAfter.toFixed(1)).toString() : '0';
  return `${r.row.labelAr}: التعداد المتوقع ${r.counts.headcount} · المعتمد ${r.groups.approvedGroups} أفواج × ${r.groups.effectiveMax} = ${approvedCap} · ${r.groups.seatless} تلميذًا دون مقعد → ⌈${r.counts.headcount}/${r.groups.effectiveMax}⌉ = ${r.groups.groupsNeeded} → فتح ${newGroupsPhraseAr(r.groups.proposedNew)} (${avgAfterStr} تلميذ/فوج بعد الفتح)`;
}

export function rowWhyAr(r: {
  row: OrganizationRow;
  counts: RowCounts;
  groups: RowGroups;
  flowsIn: Array<{ fromLabelAr: string; passers: number; ratePct: number; count: number }>;
}): string {
  const parts: string[] = [];
  parts.push(`${r.counts.repeat} معيد`);
  if (r.flowsIn.length > 0) {
    const flowStr = r.flowsIn
      .map((f) => `${f.passers} ناجح من ${f.fromLabelAr} × ${formatNum(f.ratePct)}٪ = ${f.count}`)
      .join(' + ');
    parts.push(flowStr);
  } else if (r.counts.fromBelow > 0) {
    parts.push(`${r.counts.fromBelow} قادم من المستوى الأدنى`);
  }
  if (r.counts.arrivals > 0) parts.push(`${r.counts.arrivals} وافد`);
  const minusPart = r.counts.transfersOut > 0 ? ` − ${r.counts.transfersOut} محوَّل` : '';

  const avgStr =
    r.groups.averagePerGroup !== null
      ? ` (${Number(r.groups.averagePerGroup.toFixed(1)).toString()} / فوج)`
      : '';

  let balanceStr = 'كافٍ';
  if (r.groups.difference > 0) {
    balanceStr = `عجز ${r.groups.difference}`;
  } else if (r.groups.difference < 0) {
    balanceStr = `فائض ${Math.abs(r.groups.difference)}`;
  }

  return `${r.row.labelAr}: ${parts.join(' + ')}${minusPart} = ${r.counts.headcount} → ⌈${r.counts.headcount} / ${r.groups.effectiveMax}⌉ = ${r.groups.groupsNeeded} أفواج${avgStr} · المعتمد ${r.groups.approvedGroups} → ${balanceStr}`;
}
