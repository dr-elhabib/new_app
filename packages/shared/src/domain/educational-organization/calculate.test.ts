import { describe, expect, it } from 'vitest';
import { calculateOrganization } from './calculate';
import { organizationFixtureMiddle, organizationFixtureSecondary } from './fixtures';

describe('calculateOrganization', () => {
  it('middle fixture: level totals = sum of rows, proposedNew = sum, every student once, pure', () => {
    const input = organizationFixtureMiddle();
    const res1 = calculateOrganization(input);
    const res2 = calculateOrganization(input);

    expect(res1).toEqual(res2);

    for (const lvl of res1.levels) {
      const lvlRows = res1.rows.filter((r) => r.row.levelCode === lvl.levelCode);
      expect(lvl.counts.headcount).toBe(lvlRows.reduce((s, r) => s + r.counts.headcount, 0));
      expect(lvl.counts.registered).toBe(lvlRows.reduce((s, r) => s + r.counts.registered, 0));
      expect(lvl.groups.proposedNew).toBe(lvlRows.reduce((s, r) => s + r.groups.proposedNew, 0));
    }

    expect(res1.establishment.proposedNew).toBe(
      res1.rows.reduce((s, r) => s + r.groups.proposedNew, 0),
    );
    expect(res1.students).toHaveLength(input.students.length);
    expect(res1.establishment.counts.registered).toBe(
      res1.classes.reduce((s, c) => s + c.counts.registered, 0),
    );
  });

  it('secondary fixture: specialties are separate rows, flows sum to passers, findings present', () => {
    const input = organizationFixtureSecondary();
    const res = calculateOrganization(input);

    expect(res.rows.some((r) => r.row.key === '2AS|TM|ENG_CIV')).toBe(true);
    expect(res.rows.some((r) => r.row.key === '2AS|TM|ENG_ELEC')).toBe(true);

    for (const flow of res.flows) {
      expect(flow.to.reduce((s, t) => s + t.count, 0)).toBe(flow.passers);
    }

    expect(res.findings.length).toBeGreaterThan(0);
    expect(res.byDiagnosis.length).toBeGreaterThan(0);
    expect(res.proposedGroups.length).toBeGreaterThan(0);
  });

  it('overrides: CELL headcount replaces value and GROUP_REQUEST REJECTED triggers overcrowding rule', () => {
    const base = organizationFixtureMiddle();
    const withCell = {
      ...base,
      overrides: [
        {
          kind: 'CELL' as const,
          station: 'T1' as const,
          rowKey: '2AM||',
          field: 'headcount' as const,
          value: 99,
          reasonAr: 'تعديل يدوي',
        },
      ],
    };
    const resCell = calculateOrganization(withCell);
    const row2 = resCell.rows.find((r) => r.row.key === '2AM||')!;
    expect(row2.counts.headcount).toBe(99);
    expect(row2.cellOverridden).toBe(true);
    expect(resCell.levels.find((l) => l.levelCode === '2AM')!.counts.headcount).toBe(99);

    const withReject = {
      ...base,
      overrides: [
        {
          kind: 'GROUP_REQUEST' as const,
          station: 'T1' as const,
          rowKey: '1AM||',
          decision: 'REJECTED' as const,
          value: null,
          reasonAr: 'لا توجد حجرات',
        },
      ],
    };
    const resReject = calculateOrganization(withReject);
    const row1 = resReject.rows.find((r) => r.row.key === '1AM||')!;
    expect(row1.groups.keptNew).toBe(0);
    expect(row1.groups.averageAfter).toBe(43);
    expect(resReject.findings.some((f) => f.diagnosis.titleAr === 'اكتظاظ متوقع')).toBe(true);
  });
});
