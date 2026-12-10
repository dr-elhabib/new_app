import { describe, expect, it } from 'vitest';
import { computeRowGroups, roomShortfall } from './groups';

describe('computeRowGroups & roomShortfall', () => {
  const base = {
    maxPerGroup: 40,
    tolerance: 0,
    minGroupSize: 20,
    currentGroups: 4,
    approvedGroups: 4,
    cellGroupsOverride: null,
    decision: null,
  };

  it('172 students, approved 4, max 40 -> seatless 12, groupsNeeded 5, proposedNew 1, averageAfter 34.4', () => {
    const g = computeRowGroups({ ...base, headcount: 172 });
    expect(g.seatless).toBe(12);
    expect(g.groupsNeeded).toBe(5);
    expect(g.proposedNew).toBe(1);
    expect(g.keptNew).toBe(1);
    expect(g.averageAfter).toBeCloseTo(34.4, 5);
    expect(g.decision).toBe('ACCEPTED');
    expect(g.smallGroup).toBe(false);
  });

  it('same with tolerance 3 -> proposedNew 0, seatless 0', () => {
    const g = computeRowGroups({ ...base, headcount: 172, tolerance: 3 });
    expect(g.effectiveMax).toBe(43);
    expect(g.seatless).toBe(0);
    expect(g.groupsNeeded).toBe(4);
    expect(g.proposedNew).toBe(0);
    expect(g.keptNew).toBe(0);
    expect(g.decision).toBeNull();
  });

  it('a newly opened row: approved 0, headcount 30, max 40 -> proposedNew 1', () => {
    const g = computeRowGroups({
      ...base,
      headcount: 30,
      currentGroups: 0,
      approvedGroups: 0,
    });
    expect(g.groupsNeeded).toBe(1);
    expect(g.proposedNew).toBe(1);
    expect(g.keptNew).toBe(1);
    expect(g.averageAfter).toBe(30);
  });

  it('a surplus: approved 3, needed 2 -> difference -1, proposedNew 0', () => {
    const g = computeRowGroups({
      ...base,
      headcount: 70,
      currentGroups: 3,
      approvedGroups: 3,
    });
    expect(g.groupsNeeded).toBe(2);
    expect(g.difference).toBe(-1);
    expect(g.proposedNew).toBe(0);
  });

  it('REJECTED keeps 0 new and averageAfter = headcount / approved', () => {
    const g = computeRowGroups({
      ...base,
      headcount: 172,
      decision: { decision: 'REJECTED', value: null, reasonAr: 'لا توجد حجرات' },
    });
    expect(g.proposedNew).toBe(1);
    expect(g.keptNew).toBe(0);
    expect(g.decision).toBe('REJECTED');
    expect(g.decisionReasonAr).toBe('لا توجد حجرات');
    expect(g.averageAfter).toBe(43);
  });

  it('MODIFIED 2 keeps 2', () => {
    const g = computeRowGroups({
      ...base,
      headcount: 250,
      decision: { decision: 'MODIFIED', value: 2, reasonAr: 'تعديل' },
    });
    expect(g.proposedNew).toBe(3);
    expect(g.keptNew).toBe(2);
    expect(g.decision).toBe('MODIFIED');
    expect(g.averageAfter).toBeCloseTo(250 / 6, 5);
  });

  it('headcount 0 -> groupsNeeded 0, averagePerGroup null', () => {
    const g = computeRowGroups({ ...base, headcount: 0 });
    expect(g.groupsNeeded).toBe(0);
    expect(g.averagePerGroup).toBeNull();
  });

  it('headcount 30, approved 2, minGroupSize 20 -> smallGroup true', () => {
    const g = computeRowGroups({
      ...base,
      headcount: 30,
      currentGroups: 2,
      approvedGroups: 2,
      minGroupSize: 20,
    });
    expect(g.averageAfter).toBe(15);
    expect(g.smallGroup).toBe(true);
  });

  it('roomShortfall computes max(0, approved + kept - rooms) or 0 when rooms is null', () => {
    expect(roomShortfall({ rooms: 20, approvedTotal: 19, keptNewTotal: 3 })).toBe(2);
    expect(roomShortfall({ rooms: null, approvedTotal: 19, keptNewTotal: 3 })).toBe(0);
  });
});
