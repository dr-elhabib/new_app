import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ErrorCode, SchoolType } from '@oriachad/shared';
import { eq } from 'drizzle-orm';
import { LEVEL_ID, resetDb, SPECIALTY_ID, STREAM_ID } from '../../test/support/db';
import type { OwnerScope } from '../access/scope';
import { loadEnv } from '../config/env';
import { closeDb, createDb, type Database } from '../db/client';
import {
  adviserSpecialties,
  classes,
  desireChanges,
  desires,
  enrollments,
  orientationOptions,
  schoolYears,
  students,
  users,
} from '../db/schema/index';
import { UnitOfWork } from '../db/unit-of-work';
import { DesiresImportDef } from './desires-import.def';
import { DesiresRepository } from './desires.repository';
import { DesiresService } from './desires.service';

describe('DesiresService & DesiresImportDef', () => {
  let db: Database;
  let service: DesiresService;
  let importDef: DesiresImportDef;

  let adviserAId: number;
  let adviserBId: number;
  let yearId: number;

  let class4AmId: number;
  let class1AsStId: number;
  let class3AmId: number;
  let classAdviserBId: number;

  let student4Am1Id: number;
  let student4Am2Id: number;
  let student1As1Id: number;

  let opt4AmStId: number;
  let opt4AmLId: number;
  let opt1AsSeId: number;
  let opt1AsTmCivId: number; // offered specialty
  let opt1AsTmElecId: number; // unoffered specialty

  beforeAll(() => {
    db = createDb(loadEnv()).db;
    const uow = new UnitOfWork(db);
    const repo = new DesiresRepository(db);
    service = new DesiresService(uow, repo);
    importDef = new DesiresImportDef(db, repo, service);
  });

  afterAll(async () => {
    await closeDb();
  });

  beforeEach(async () => {
    await resetDb(db);

    const [uA, uB] = await db
      .insert(users)
      .values([
        {
          email: 'adviser-a@test.dz',
          phone: '0550000001',
          passwordHash: 'hash',
          fullName: 'مستشار أ',
          schoolType: SchoolType.SECONDARY,
          role: 'ADVISER',
          status: 'ACTIVE',
        },
        {
          email: 'adviser-b@test.dz',
          phone: '0550000002',
          passwordHash: 'hash',
          fullName: 'مستشار ب',
          schoolType: SchoolType.SECONDARY,
          role: 'ADVISER',
          status: 'ACTIVE',
        },
      ])
      .returning();
    adviserAId = uA!.id;
    adviserBId = uB!.id;

    const [yr] = await db
      .insert(schoolYears)
      .values({
        label: '2026/2027',
        startsOn: '2026-09-01',
        endsOn: '2027-06-30',
        published: true,
      })
      .returning();
    yearId = yr!.id;

    // Offered specialty for adviser A: ENG_CIV only (ENG_ELEC is unoffered)
    await db.insert(adviserSpecialties).values({
      adviserId: adviserAId,
      specialtyId: SPECIALTY_ID.ENG_CIV!,
    });

    const insertedOpts = await db
      .insert(orientationOptions)
      .values([
        {
          levelCode: '4AM',
          sourceStreamCode: null,
          type: 'STREAM',
          targetStreamId: STREAM_ID.ST!,
          targetSpecialtyId: null,
          nameAr: 'جذع مشترك علوم وتكنولوجيا',
          orderIndex: 1,
        },
        {
          levelCode: '4AM',
          sourceStreamCode: null,
          type: 'STREAM',
          targetStreamId: STREAM_ID.L!,
          targetSpecialtyId: null,
          nameAr: 'جذع مشترك آداب',
          orderIndex: 2,
        },
        {
          levelCode: '1AS',
          sourceStreamCode: 'ST',
          type: 'STREAM',
          targetStreamId: STREAM_ID.SE!,
          targetSpecialtyId: null,
          nameAr: 'علوم تجريبية',
          orderIndex: 3,
        },
        {
          levelCode: '1AS',
          sourceStreamCode: 'ST',
          type: 'STREAM',
          targetStreamId: STREAM_ID.TM!,
          targetSpecialtyId: SPECIALTY_ID.ENG_CIV!,
          nameAr: 'هندسة مدنية — تابعة لشعبة الهندسة',
          orderIndex: 4,
        },
        {
          levelCode: '1AS',
          sourceStreamCode: 'ST',
          type: 'STREAM',
          targetStreamId: STREAM_ID.TM!,
          targetSpecialtyId: SPECIALTY_ID.ENG_ELEC!,
          nameAr: 'هندسة كهربائية — تابعة لشعبة الهندسة',
          orderIndex: 5,
        },
      ])
      .returning();

    opt4AmStId = insertedOpts[0]!.id;
    opt4AmLId = insertedOpts[1]!.id;
    opt1AsSeId = insertedOpts[2]!.id;
    opt1AsTmCivId = insertedOpts[3]!.id;
    opt1AsTmElecId = insertedOpts[4]!.id;

    const [c4Am, c1As, c3Am, cB] = await db
      .insert(classes)
      .values([
        {
          adviserId: adviserAId,
          schoolYearId: yearId,
          code: '4AM1',
          levelId: LEVEL_ID['4AM']!,
          streamId: null,
        },
        {
          adviserId: adviserAId,
          schoolYearId: yearId,
          code: '1AS-ST1',
          levelId: LEVEL_ID['1AS']!,
          streamId: STREAM_ID.ST!,
        },
        {
          adviserId: adviserAId,
          schoolYearId: yearId,
          code: '3AM1',
          levelId: LEVEL_ID['3AM']!,
          streamId: null,
        },
        {
          adviserId: adviserBId,
          schoolYearId: yearId,
          code: '4AM1',
          levelId: LEVEL_ID['4AM']!,
          streamId: null,
        },
      ])
      .returning();

    class4AmId = c4Am!.id;
    class1AsStId = c1As!.id;
    class3AmId = c3Am!.id;
    classAdviserBId = cB!.id;

    const [s1, s2, s3] = await db
      .insert(students)
      .values([
        {
          adviserId: adviserAId,
          fullName: 'أحمد بن علي',
          normalizedName: 'احمد بن علي',
          birthDate: '2011-05-10',
          sex: 'M',
        },
        {
          adviserId: adviserAId,
          fullName: 'سارة محمد',
          normalizedName: 'سارة محمد',
          birthDate: '2011-08-22',
          sex: 'F',
        },
        {
          adviserId: adviserAId,
          fullName: 'ياسين كريم',
          normalizedName: 'ياسين كريم',
          birthDate: '2010-03-14',
          sex: 'M',
        },
      ])
      .returning();

    student4Am1Id = s1!.id;
    student4Am2Id = s2!.id;
    student1As1Id = s3!.id;

    await db.insert(enrollments).values([
      {
        schoolYearId: yearId,
        studentId: student4Am1Id,
        classId: class4AmId,
      },
      {
        schoolYearId: yearId,
        studentId: student4Am2Id,
        classId: class4AmId,
      },
      {
        schoolYearId: yearId,
        studentId: student1As1Id,
        classId: class1AsStId,
      },
    ]);
  });

  const scopeA = (): OwnerScope => ({
    adviserId: adviserAId,
    yearId,
    isPreviousYear: false,
    readOnly: false,
  });

  const scopeB = (): OwnerScope => ({
    adviserId: adviserBId,
    yearId,
    isPreviousYear: false,
    readOnly: false,
  });

  it('rejects class belonging to another adviser with NOT_FOUND', async () => {
    await expect(service.getClassDesires(scopeA(), classAdviserBId)).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
    await expect(
      service.saveClassDesires(scopeB(), class4AmId, { source: 'GRID', items: [] }),
    ).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });

  it('rejects non-4AM/1AS classes with VALIDATION', async () => {
    await expect(service.getClassDesires(scopeA(), class3AmId)).rejects.toMatchObject({
      code: ErrorCode.VALIDATION,
    });
    await expect(
      service.saveClassDesires(scopeA(), class3AmId, { source: 'GRID', items: [] }),
    ).rejects.toMatchObject({
      code: ErrorCode.VALIDATION,
    });
  });

  it('saves valid desires in one transaction and reports completeness', async () => {
    const saved = await service.saveClassDesires(scopeA(), class4AmId, {
      source: 'GRID',
      items: [
        {
          studentId: student4Am1Id,
          wishes: [
            { rank: 1, optionId: opt4AmStId },
            { rank: 2, optionId: opt4AmLId },
          ],
        },
      ],
    });

    expect(saved.completeness).toEqual({
      filled: 1,
      total: 2,
      missingStudents: [{ studentId: student4Am2Id, studentNameAr: 'سارة محمد' }],
    });
    expect(saved.students.find((s) => s.studentId === student4Am1Id)?.wishes).toHaveLength(2);
  });

  it('rejects duplicate options, non-contiguous ranks, and disallowed options', async () => {
    // Duplicate option
    await expect(
      service.saveClassDesires(scopeA(), class4AmId, {
        source: 'GRID',
        items: [
          {
            studentId: student4Am1Id,
            wishes: [
              { rank: 1, optionId: opt4AmStId },
              { rank: 2, optionId: opt4AmStId },
            ],
          },
        ],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION });

    // Non-contiguous ranks [1, 3]
    await expect(
      service.saveClassDesires(scopeA(), class4AmId, {
        source: 'GRID',
        items: [
          {
            studentId: student4Am1Id,
            wishes: [
              { rank: 1, optionId: opt4AmStId },
              { rank: 3, optionId: opt4AmLId },
            ],
          },
        ],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION });

    // Disallowed option (1AS option in a 4AM class)
    await expect(
      service.saveClassDesires(scopeA(), class4AmId, {
        source: 'GRID',
        items: [
          {
            studentId: student4Am1Id,
            wishes: [{ rank: 1, optionId: opt1AsSeId }],
          },
        ],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION });

    // Disallowed unoffered specialty option (not enabled yet)
    await expect(
      service.saveClassDesires(scopeA(), class1AsStId, {
        source: 'GRID',
        items: [
          {
            studentId: student1As1Id,
            wishes: [{ rank: 1, optionId: opt1AsTmElecId }],
          },
        ],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION });
  });

  it('allows toggling on an unoffered 1AS specialty option and blocks toggling it off while active-year desires reference it', async () => {
    const before = await service.getClassDesires(scopeA(), class1AsStId);
    expect(before.allowedOptions.map((o) => o.id)).toEqual([opt1AsSeId, opt1AsTmCivId]);
    expect(before.unofferedOptions).toEqual([
      expect.objectContaining({ id: opt1AsTmElecId, enabled: false, inUse: false }),
    ]);

    // Enable unoffered option
    await service.toggleUnofferedOption(scopeA(), { optionId: opt1AsTmElecId, enabled: true });

    const afterEnable = await service.getClassDesires(scopeA(), class1AsStId);
    expect(afterEnable.allowedOptions.map((o) => o.id)).toEqual([
      opt1AsSeId,
      opt1AsTmCivId,
      opt1AsTmElecId,
    ]);

    // Save a desire referencing the unoffered option
    await service.saveClassDesires(scopeA(), class1AsStId, {
      source: 'GRID',
      items: [
        {
          studentId: student1As1Id,
          wishes: [{ rank: 1, optionId: opt1AsTmElecId }],
        },
      ],
    });

    // Toggling off must be blocked with CONFLICT while active-year desires reference it
    await expect(
      service.toggleUnofferedOption(scopeA(), { optionId: opt1AsTmElecId, enabled: false }),
    ).rejects.toMatchObject({ code: ErrorCode.CONFLICT });

    // Clear the desire, then toggling off succeeds
    await service.saveClassDesires(scopeA(), class1AsStId, {
      source: 'GRID',
      items: [{ studentId: student1As1Id, wishes: [] }],
    });
    await service.toggleUnofferedOption(scopeA(), { optionId: opt1AsTmElecId, enabled: false });

    const afterDisable = await service.getClassDesires(scopeA(), class1AsStId);
    expect(afterDisable.allowedOptions.map((o) => o.id)).toEqual([opt1AsSeId, opt1AsTmCivId]);
  });

  it('DesiresImportDef flags unknown options and duplicate wishes during check, and commits valid rows', async () => {
    const badIssues = await importDef.resolve(
      [
        {
          row: 3,
          value: {
            fullName: 'أحمد بن علي',
            birthDate: '2011-05-10',
            wishes: [
              { rank: 1, rawOption: 'خيار مجهول' },
              { rank: 2, rawOption: 'جذع مشترك آداب' },
            ],
          },
        },
        {
          row: 4,
          value: {
            fullName: 'سارة محمد',
            birthDate: '2011-08-22',
            wishes: [
              { rank: 1, rawOption: 'جذع مشترك آداب' },
              { rank: 2, rawOption: 'جذع مشترك آداب' },
            ],
          },
        },
      ],
      {
        scope: scopeA(),
        aliases: {} as never,
        options: { classId: class4AmId },
      },
    );

    expect(badIssues.some((i) => i.row === 3 && i.code === 'UNKNOWN_OPTION')).toBe(true);
    expect(badIssues.some((i) => i.row === 4 && i.code === 'DUPLICATE_OPTION')).toBe(true);

    const commitRes = await importDef.commit(
      [
        {
          fullName: 'أحمد بن علي',
          birthDate: '2011-05-10',
          wishes: [
            { rank: 1, rawOption: 'جذع مشترك علوم وتكنولوجيا' },
            { rank: 2, rawOption: 'جذع مشترك آداب' },
          ],
        },
      ],
      {
        scope: scopeA(),
        aliases: {} as never,
        options: { classId: class4AmId },
        tx: db,
      },
    );

    expect(commitRes.committed).toBe(1);
    const stored = await db.select().from(desires).where(eq(desires.studentId, student4Am1Id));
    expect(stored).toHaveLength(2);
  });

  it('records one change per student whose ordered wishes changed', async () => {
    await service.saveClassDesires(scopeA(), class4AmId, {
      source: 'GRID',
      items: [
        { studentId: student4Am1Id, wishes: [{ rank: 1, optionId: opt4AmStId }, { rank: 2, optionId: opt4AmLId }] },
        { studentId: student4Am2Id, wishes: [{ rank: 1, optionId: opt4AmLId }] },
      ],
    });

    await service.saveClassDesires(scopeA(), class4AmId, {
      source: 'GRID',
      items: [
        { studentId: student4Am1Id, wishes: [{ rank: 1, optionId: opt4AmLId }, { rank: 2, optionId: opt4AmStId }] },
        { studentId: student4Am2Id, wishes: [{ rank: 1, optionId: opt4AmLId }] },
      ],
    });

    const rows = await db.select().from(desireChanges).orderBy(desireChanges.id);
    const secondWave = rows.filter((r) => r.before.length > 0);
    expect(secondWave).toHaveLength(1);
    expect(secondWave[0]).toMatchObject({
      studentId: student4Am1Id,
      source: 'GRID',
      before: [
        { rank: 1, optionId: opt4AmStId },
        { rank: 2, optionId: opt4AmLId },
      ],
      after: [
        { rank: 1, optionId: opt4AmLId },
        { rank: 2, optionId: opt4AmStId },
      ],
      reasonAr: null,
    });
  });

  it('writes nothing when wishes are unchanged', async () => {
    await service.saveClassDesires(scopeA(), class4AmId, {
      source: 'GRID',
      items: [{ studentId: student4Am1Id, wishes: [{ rank: 1, optionId: opt4AmStId }] }],
    });
    const beforeCount = (await db.select().from(desireChanges)).length;

    await service.saveClassDesires(scopeA(), class4AmId, {
      source: 'GRID',
      items: [{ studentId: student4Am1Id, wishes: [{ rank: 1, optionId: opt4AmStId }] }],
    });
    const afterCount = (await db.select().from(desireChanges)).length;
    expect(afterCount).toBe(beforeCount);
  });

  it('first entry is recorded with before = []', async () => {
    await service.saveClassDesires(scopeA(), class4AmId, {
      source: 'GRID',
      items: [{ studentId: student4Am1Id, wishes: [{ rank: 1, optionId: opt4AmStId }] }],
    });
    const rows = await db.select().from(desireChanges);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.before).toEqual([]);
    expect(rows[0]!.after).toEqual([{ rank: 1, optionId: opt4AmStId }]);
  });

  it('ENTRY save keeps the reason', async () => {
    await service.saveClassDesires(scopeA(), class4AmId, {
      source: 'GRID',
      items: [{ studentId: student4Am1Id, wishes: [{ rank: 1, optionId: opt4AmStId }] }],
    });
    await service.saveClassDesires(scopeA(), class4AmId, {
      source: 'ENTRY',
      items: [{ studentId: student4Am1Id, wishes: [{ rank: 1, optionId: opt4AmLId }], reasonAr: 'بعد مقابلة' }],
    });
    const rows = await db.select().from(desireChanges).orderBy(desireChanges.id);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({
      source: 'ENTRY',
      reasonAr: 'بعد مقابلة',
    });
  });
});
