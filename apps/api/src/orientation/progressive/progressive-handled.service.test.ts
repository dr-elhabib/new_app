import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SchoolType } from '@oriachad/shared';
import { LEVEL_ID, resetDb } from '../../../test/support/db';
import type { OwnerScope } from '../../access/scope';
import { loadEnv } from '../../config/env';
import { closeDb, createDb, type Database } from '../../db/client';
import {
  classes,
  diagnoses,
  enrollments,
  followUps,
  guidanceGroups,
  interviewAttendance,
  interviews,
  schoolYears,
  students,
  users,
} from '../../db/schema/index';
import { ProgressiveHandledService } from './progressive-handled.service';

describe('ProgressiveHandledService', () => {
  let db: Database;
  let service: ProgressiveHandledService;
  let scope: OwnerScope;
  let studentId: number;
  let diagnosisId: number;

  beforeAll(() => {
    db = createDb(loadEnv()).db;
    service = new ProgressiveHandledService();
  });

  afterAll(async () => {
    await closeDb();
  });

  beforeEach(async () => {
    await resetDb(db);
    const [u] = await db
      .insert(users)
      .values({
        email: 'prog-handled@test.dz',
        phone: '0550000010',
        passwordHash: 'hash',
        fullName: 'مستشار',
        schoolType: SchoolType.MIDDLE,
        role: 'ADVISER',
        status: 'ACTIVE',
      })
      .returning();
    const [yr] = await db
      .insert(schoolYears)
      .values({ label: '2026/2027', startsOn: '2026-09-01', endsOn: '2027-06-30', published: true })
      .returning();
    scope = { adviserId: u!.id, yearId: yr!.id, readOnly: false };

    const [cls] = await db
      .insert(classes)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        levelId: LEVEL_ID['4AM']!,
        code: '4AM1',
      })
      .returning();
    const [st] = await db
      .insert(students)
      .values({
        adviserId: scope.adviserId,
        fullName: 'أحمد بن علي',
        normalizedName: 'احمد بن علي',
        sex: 'M',
        birthDate: '2012-01-01',
        status: 'ACTIVE',
      })
      .returning();
    studentId = st!.id;
    await db.insert(enrollments).values({
      studentId,
      schoolYearId: scope.yearId,
      classId: cls!.id,
    });

    const [diag] = await db
      .insert(diagnoses)
      .values({ categoryAr: 'التوجيه', titleAr: 'تراجع الملمح' })
      .returning();
    diagnosisId = diag!.id;
  });

  const snap = (id: number) => ({
    id,
    version: 1,
    titleAr: 'تراجع الملمح',
    categoryAr: 'التوجيه',
    supportStudents: [],
    supportCounselors: [],
    requiredProcedures: [],
    directionSheds: [],
    supports: [],
  });

  it('transitions NOT_HANDLED -> SCHEDULED -> HANDLED and ignores casework before since', async () => {
    const since = new Date('2027-03-01T10:00:00Z');
    const beforeSince = new Date('2027-02-01T10:00:00Z');
    const afterSince = new Date('2027-03-05T10:00:00Z');
    const pairs = [{ studentId, diagnosisId }];

    // Interview before `since` is ignored
    await db.insert(interviews).values({
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      number: 1,
      kind: 'INDIVIDUAL',
      studentId,
      status: 'DONE',
      diagnosisSnapshot: snap(diagnosisId),
      createdAt: beforeSince,
      updatedAt: beforeSince,
    });
    expect(await service.compute(db, scope, { since, pairs })).toEqual({
      [`${studentId}:${diagnosisId}`]: 'NOT_HANDLED',
    });

    // Scheduled individual interview after `since` -> SCHEDULED
    const [scheduled] = await db
      .insert(interviews)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        number: 2,
        kind: 'INDIVIDUAL',
        studentId,
        status: 'SCHEDULED',
        diagnosisSnapshot: snap(diagnosisId),
        createdAt: afterSince,
        updatedAt: afterSince,
      })
      .returning();
    expect(await service.compute(db, scope, { since, pairs })).toEqual({
      [`${studentId}:${diagnosisId}`]: 'SCHEDULED',
    });

    // Done individual interview -> HANDLED
    await db.insert(interviews).values({
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      number: 3,
      kind: 'INDIVIDUAL',
      studentId,
      status: 'DONE',
      diagnosisSnapshot: snap(diagnosisId),
      createdAt: afterSince,
      updatedAt: afterSince,
    });
    expect(await service.compute(db, scope, { since, pairs })).toEqual({
      [`${studentId}:${diagnosisId}`]: 'HANDLED',
    });
    expect(scheduled).toBeDefined();
  });

  it('marks HANDLED when student attended a DONE group session and SCHEDULED on open follow-up', async () => {
    const since = new Date('2027-03-01T10:00:00Z');
    const afterSince = new Date('2027-03-05T10:00:00Z');
    const pairs = [{ studentId, diagnosisId }];

    await db.insert(followUps).values({
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      number: 1,
      kind: 'INDIVIDUAL',
      studentId,
      diagnosisId,
      titleAr: 'متابعة',
      openedOn: '2027-03-05',
      lastActivityOn: '2027-03-05',
      status: 'OPEN',
      createdAt: afterSince,
      updatedAt: afterSince,
    });
    expect(await service.compute(db, scope, { since, pairs })).toEqual({
      [`${studentId}:${diagnosisId}`]: 'SCHEDULED',
    });

    const [grp] = await db
      .insert(guidanceGroups)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        source: 'ANALYSIS',
        nameAr: 'فوج التوجيه',
        diagnosisId,
      })
      .returning();
    const [grpInterview] = await db
      .insert(interviews)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        number: 4,
        kind: 'GROUP',
        groupId: grp!.id,
        status: 'DONE',
        diagnosisSnapshot: snap(diagnosisId),
        createdAt: afterSince,
        updatedAt: afterSince,
      })
      .returning();
    await db.insert(interviewAttendance).values({
      interviewId: grpInterview!.id,
      studentId,
      present: true,
    });

    expect(await service.compute(db, scope, { since, pairs })).toEqual({
      [`${studentId}:${diagnosisId}`]: 'HANDLED',
    });
  });
});
