import type { RowGroups } from './types';

export function computeRowGroups(p: {
  headcount: number;
  maxPerGroup: number;
  tolerance: number;
  minGroupSize: number;
  currentGroups: number;
  approvedGroups: number;
  cellGroupsOverride: number | null;
  decision: { decision: 'MODIFIED' | 'REJECTED'; value: number | null; reasonAr: string } | null;
}): RowGroups {
  const effectiveMax = Math.max(1, p.maxPerGroup + p.tolerance);
  const approvedCapacity = p.approvedGroups * effectiveMax;
  const seatless = Math.max(0, p.headcount - approvedCapacity);
  const computedNeeded = p.headcount === 0 ? 0 : Math.ceil(p.headcount / effectiveMax);
  const groupsNeeded = p.cellGroupsOverride ?? computedNeeded;
  const averagePerGroup =
    p.headcount > 0 && groupsNeeded > 0 ? p.headcount / groupsNeeded : null;
  const difference = groupsNeeded - p.approvedGroups;
  const proposedNew = Math.max(0, difference);

  let keptNew = proposedNew;
  let decision: RowGroups['decision'] = proposedNew > 0 ? 'ACCEPTED' : null;
  let decisionReasonAr: string | null = null;

  if (proposedNew > 0 && p.decision) {
    decision = p.decision.decision;
    decisionReasonAr = p.decision.reasonAr;
    if (p.decision.decision === 'REJECTED') {
      keptNew = 0;
    } else if (p.decision.decision === 'MODIFIED') {
      keptNew = p.decision.value ?? proposedNew;
    }
  } else if (proposedNew === 0) {
    keptNew = 0;
  }

  const totalGroupsAfter = p.approvedGroups + keptNew;
  const averageAfter =
    p.headcount > 0 && totalGroupsAfter > 0 ? p.headcount / totalGroupsAfter : null;
  const smallGroup = averageAfter !== null && averageAfter < p.minGroupSize;

  return {
    maxPerGroup: p.maxPerGroup,
    effectiveMax,
    groupsNeeded,
    averagePerGroup,
    currentGroups: p.currentGroups,
    approvedGroups: p.approvedGroups,
    difference,
    seatless,
    proposedNew,
    keptNew,
    averageAfter,
    smallGroup,
    decision,
    decisionReasonAr,
  };
}

export function roomShortfall(p: {
  rooms: number | null;
  approvedTotal: number;
  keptNewTotal: number;
}): number {
  if (p.rooms === null) return 0;
  return Math.max(0, p.approvedTotal + p.keptNewTotal - p.rooms);
}
