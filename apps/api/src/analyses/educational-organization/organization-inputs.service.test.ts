import { describe, expect, it, vi } from 'vitest';
import { organizationSettingsBodySchema } from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { OrganizationInputsService } from './organization-inputs.service';

const scope: OwnerScope = {
  adviserId: 10,
  yearId: 2026,
  readOnly: false,
};

function makeMocks() {
  const repo = {
    executor: {},
    findSchoolType: vi.fn().mockResolvedValue('MIDDLE'),
    findSchoolYearStartYear: vi.fn().mockResolvedValue(2026),
    listLevels: vi.fn().mockResolvedValue([
      { code: '1AM', orderIndex: 1, nameAr: 'الأولى متوسط' },
      { code: '2AM', orderIndex: 2, nameAr: 'الثانية متوسط' },
    ]),
    listStreams: vi.fn().mockResolvedValue([]),
    listSpecialties: vi.fn().mockResolvedValue([]),
    listOfferedSpecialtyCodes: vi.fn().mockResolvedValue([]),
    listClasses: vi.fn().mockResolvedValue([
      { id: 1, code: '1AM1', levelCode: '1AM', streamCode: null, specialtyCode: null },
    ]),
    curriculumByLevelAndStream: vi.fn().mockResolvedValue({
      '1AM|': [{ code: 'AR', coefficient: 2 }],
    }),
    listEnrollmentsWithStudents: vi.fn().mockResolvedValue([
      {
        id: 101,
        nameAr: 'أحمد',
        classId: 1,
        classCode: '1AM1',
        levelCode: '1AM',
        streamCode: null,
        specialtyCode: null,
        birthDate: '2014-05-01',
        repeatCount: 0,
        status: 'ACTIVE',
      },
      {
        id: 102,
        nameAr: 'سارة',
        classId: 1,
        classCode: '1AM1',
        levelCode: '1AM',
        streamCode: null,
        specialtyCode: null,
        birthDate: '2014-06-01',
        repeatCount: 0,
        status: 'ACTIVE',
      },
    ]),
    listStationMarks: vi.fn().mockResolvedValue([
      { studentId: 101, term: 'T1', subjectCode: 'AR', mark: 12, isAbsent: false },
      { studentId: 101, term: 'T2', subjectCode: 'AR', mark: 14, isAbsent: false },
    ]),
    listStoredAverages: vi.fn().mockResolvedValue([]),
    countMovements: vi.fn().mockResolvedValue({ '1AM||': { arrivals: 2, transfersOut: 1 } }),
    listLastYearFlows: vi.fn().mockResolvedValue([]),
    findSettings: vi.fn().mockResolvedValue(null),
    listOverrides: vi.fn().mockResolvedValue([]),
  };

  const rules = {
    activeFor: vi.fn().mockResolvedValue([]),
    subjectNamesAr: vi.fn().mockResolvedValue({ AR: 'اللغة العربية' }),
  };

  const diagnoses = {
    snapshotsByIds: vi.fn().mockResolvedValue(new Map()),
  };

  return { repo, rules, diagnoses };
}

describe('OrganizationInputsService', () => {
  it('builds rows, students with station averages, movements and last-year flows into OrganizationInput', async () => {
    const { repo, rules, diagnoses } = makeMocks();
    const svc = new OrganizationInputsService(repo as never, rules as never, diagnoses as never);

    const { input, counts } = await svc.load(scope, 'T1');

    expect(input.rows.map((r) => r.key)).toEqual(['1AM||', '2AM||']);
    expect(input.students).toHaveLength(2);
    expect(input.students[0]!.average).toBe(12);
    expect(input.students[1]!.average).toBeNull();
    expect(input.movements['1AM||']).toEqual({ arrivals: 2, transfersOut: 1 });
    expect(counts.enrollments).toBe(2);
    expect(counts.studentsWithTermGrades).toBe(1);
    expect(counts.studentsWithoutAverage).toBe(1);
    expect(counts.rowsMissingRules).toBe(2);
  });

  it('T1T2 averages T1 and T2, a single available term is used as is, none gives null', async () => {
    const { repo, rules, diagnoses } = makeMocks();
    repo.listEnrollmentsWithStudents.mockResolvedValue([
      {
        id: 101,
        nameAr: 'أحمد',
        classId: 1,
        classCode: '1AM1',
        levelCode: '1AM',
        streamCode: null,
        specialtyCode: null,
        birthDate: '2014-05-01',
        repeatCount: 0,
        status: 'ACTIVE',
      },
      {
        id: 102,
        nameAr: 'سارة',
        classId: 1,
        classCode: '1AM1',
        levelCode: '1AM',
        streamCode: null,
        specialtyCode: null,
        birthDate: '2014-06-01',
        repeatCount: 0,
        status: 'ACTIVE',
      },
      {
        id: 103,
        nameAr: 'ياسين',
        classId: 1,
        classCode: '1AM1',
        levelCode: '1AM',
        streamCode: null,
        specialtyCode: null,
        birthDate: '2014-07-01',
        repeatCount: 0,
        status: 'ACTIVE',
      },
    ]);
    repo.listStationMarks.mockResolvedValue([
      { studentId: 101, term: 'T1', subjectCode: 'AR', mark: 12, isAbsent: false },
      { studentId: 101, term: 'T2', subjectCode: 'AR', mark: 14, isAbsent: false },
      { studentId: 102, term: 'T1', subjectCode: 'AR', mark: 10, isAbsent: false },
    ]);

    const svc = new OrganizationInputsService(repo as never, rules as never, diagnoses as never);
    const { input } = await svc.load(scope, 'T1T2');

    expect(input.students.find((s) => s.id === 101)!.average).toBe(13);
    expect(input.students.find((s) => s.id === 102)!.average).toBe(10);
    expect(input.students.find((s) => s.id === 103)!.average).toBeNull();
  });

  it('counts feed readiness: sourcesNot100 and flowsToClosedRow', async () => {
    const { repo, rules, diagnoses } = makeMocks();
    repo.findSchoolType.mockResolvedValue('SECONDARY');
    repo.listLevels.mockResolvedValue([
      { code: '1AS', orderIndex: 1, nameAr: 'الأولى ثانوي' },
      { code: '2AS', orderIndex: 2, nameAr: 'الثانية ثانوي' },
    ]);
    repo.listStreams.mockResolvedValue([
      { code: 'ST', nameAr: 'ج.م علوم' },
      { code: 'L', nameAr: 'ج.م آداب' },
      { code: 'SE', nameAr: 'علوم تجريبية' },
      { code: 'M', nameAr: 'رياضيات' },
      { code: 'GE', nameAr: 'تسيير' },
      { code: 'LP', nameAr: 'آداب' },
    ]);
    repo.listClasses.mockResolvedValue([
      { id: 1, code: '1AS-ST-1', levelCode: '1AS', streamCode: 'ST', specialtyCode: null },
    ]);
    repo.listEnrollmentsWithStudents.mockResolvedValue([]);
    repo.findSettings.mockResolvedValue({
      body: organizationSettingsBodySchema.parse({
        general: {},
        rows: {
          '2AS|M|': {
            open: false,
            admissionAverage: 10,
            maxAge: 18,
            maxRepeats: 1,
            expectedExamPassRate: null,
            maxPerGroup: null,
            approvedGroups: null,
            expectedIncoming: null,
            expectedOutgoing: null,
          },
        },
        flows: {
          '1AS|ST|': {
            '2AS|SE|': 70,
            '2AS|M|': 20, // total 90 != 100 AND points to closed row 2AS|M|
          },
        },
      }),
      version: 1,
      updatedAt: new Date().toISOString(),
    });

    const svc = new OrganizationInputsService(repo as never, rules as never, diagnoses as never);
    const { counts } = await svc.load(scope, 'T1');

    expect(counts.sourcesNot100).toBe(2); // 1AS|ST| (90) and 1AS|L| (no flows = 0)
    expect(counts.flowsToClosedRow).toBe(1); // 1AS|ST| -> 2AS|M|
  });

  it('passes scope to every repository call', async () => {
    const { repo, rules, diagnoses } = makeMocks();
    const svc = new OrganizationInputsService(repo as never, rules as never, diagnoses as never);
    await svc.load(scope, 'T1');

    expect(repo.findSchoolType).toHaveBeenCalledWith(repo.executor, scope.adviserId);
    expect(repo.listOfferedSpecialtyCodes).toHaveBeenCalledWith(repo.executor, scope);
    expect(repo.listClasses).toHaveBeenCalledWith(repo.executor, scope);
    expect(repo.listEnrollmentsWithStudents).toHaveBeenCalledWith(repo.executor, scope);
    expect(repo.countMovements).toHaveBeenCalledWith(repo.executor, scope);
    expect(repo.listLastYearFlows).toHaveBeenCalledWith(repo.executor, scope);
    expect(repo.findSettings).toHaveBeenCalledWith(repo.executor, scope);
    expect(repo.listOverrides).toHaveBeenCalledWith(repo.executor, scope, 'T1');
  });
});
