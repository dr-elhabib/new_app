import { describe, expect, it } from 'vitest';
import { calculateOrganization } from './calculate';
import { buildOrganizationDiff } from './diff';
import { organizationFixtureMiddle } from './fixtures';

describe('buildOrganizationDiff', () => {
  it('lists only the changed rows and students', () => {
    const input1 = organizationFixtureMiddle();
    const res1 = calculateOrganization(input1);

    const input2 = organizationFixtureMiddle();
    // Change student 1 average from 9.5 to 12.0 -> PASS instead of REPEAT
    input2.students[0] = { ...input2.students[0]!, average: 12 };
    const res2 = calculateOrganization(input2);

    const diff = buildOrganizationDiff(res2, res1, 'الفصل الأول', '2026-12-01T10:00:00Z');
    expect(diff.againstLabelAr).toBe('الفصل الأول');
    expect(diff.againstSavedAt).toBe('2026-12-01T10:00:00Z');
    expect(diff.studentsChanged).toEqual([
      {
        studentId: 1,
        nameAr: input2.students[0]!.nameAr,
        from: 'REPEAT',
        to: 'PASS',
      },
    ]);
    expect(diff.rows.some((r) => r.key === '1AM||')).toBe(true);
    expect(diff.rows.some((r) => r.key === '4AM||')).toBe(false);
  });
});
