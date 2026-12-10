import { describe, expect, it } from 'vitest';
import { calculateOrganization } from './calculate';
import { organizationFixtureMiddle } from './fixtures';
import { buildGroupRequest, buildOrganizationMinutes, type OrganizationDocMeta } from './report';

const meta = (station: 'T1' | 'T1T2' = 'T1'): OrganizationDocMeta => ({
  wilayaAr: 'الجزائر',
  establishmentNameAr: 'متوسطة الأمل',
  nextSchoolYearLabel: '2027/2028',
  station,
  savedAt: '2026-12-09T20:00:00Z',
  adviserNameAr: 'أحمد بن علي',
});

describe('organization report builders', () => {
  it('request lists only shortfall rows and uses keptNew', () => {
    const input = organizationFixtureMiddle();
    const res = calculateOrganization(input);
    const req = buildGroupRequest(res, meta('T1'));

    expect(req).not.toBeNull();
    expect(req!.rows).toHaveLength(1);
    expect(req!.rows[0]!.levelCode).toBe('1AM');
    expect(req!.rows[0]!.keptNew).toBe(1);
    expect(req!.subject).toBe('طلب فتح أفواج تربوية إضافية بعنوان السنة الدراسية 2027/2028');
    expect(req!.signatures).toEqual(['مستشار التوجيه', 'مدير المؤسسة']);
  });

  it('REJECTED rows are absent and returns null when nothing is kept', () => {
    const input = organizationFixtureMiddle();
    input.overrides = [
      {
        kind: 'GROUP_REQUEST',
        station: 'T1',
        rowKey: '1AM||',
        decision: 'REJECTED',
        value: null,
        reasonAr: 'لا توجد حجرات',
      },
    ];
    const res = calculateOrganization(input);
    expect(buildGroupRequest(res, meta('T1'))).toBeNull();
  });

  it('T1T2 paragraph says «الفصلين»', () => {
    const input = { ...organizationFixtureMiddle(), station: 'T1T2' as const };
    const res = calculateOrganization(input);
    const req = buildGroupRequest(res, meta('T1T2'));
    expect(req!.openingParagraphAr).toContain('الفصلين');
  });

  it('minutes diagnoses are counts per level, with no student names', () => {
    const input = organizationFixtureMiddle();
    input.overrides = [
      {
        kind: 'GROUP_REQUEST',
        station: 'T1',
        rowKey: '1AM||',
        decision: 'MODIFIED',
        value: 1,
        reasonAr: 'موافقة',
      },
    ];
    const res = calculateOrganization(input);
    const minutes = buildOrganizationMinutes(res, meta('T1'));

    expect(minutes.rows).toHaveLength(4);
    expect(minutes.diagnosesByLevel.length).toBeGreaterThan(0);
    const json = JSON.stringify(minutes.diagnosesByLevel);
    expect(json).not.toContain('تلميذ 1AM');
    expect(minutes.overrides).toHaveLength(1);
  });
});
