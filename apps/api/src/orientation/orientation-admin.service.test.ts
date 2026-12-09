import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppError, ErrorCode } from '@oriachad/shared';
import { eq } from 'drizzle-orm';
import { resetDb, SPECIALTY_ID, STREAM_ID } from '../../test/support/db';
import { loadEnv } from '../config/env';
import { closeDb, createDb, type Database } from '../db/client';
import { orientationOptions, streamProfiles, streamProfileSubjects } from '../db/schema/index';
import { UnitOfWork } from '../db/unit-of-work';
import { OrientationAdminRepository } from './orientation-admin.repository';
import { OrientationAdminService } from './orientation-admin.service';

describe('OrientationAdminService', () => {
  let db: Database;
  let service: OrientationAdminService;
  let seOptionId: number;
  let tmCivOptionId: number;
  let tmElecOptionId: number;
  let leDeOptionId: number;
  let vocOptionId: number;

  beforeAll(() => {
    db = createDb(loadEnv()).db;
    const uow = new UnitOfWork(db);
    const repo = new OrientationAdminRepository(db);
    service = new OrientationAdminService(uow, repo);
  });

  afterAll(async () => {
    await closeDb();
  });

  beforeEach(async () => {
    await resetDb(db);

    const inserted = await db
      .insert(orientationOptions)
      .values([
        {
          levelCode: '1AS',
          sourceStreamCode: 'ST',
          type: 'STREAM',
          targetStreamId: STREAM_ID.SE!,
          targetSpecialtyId: null,
          nameAr: 'علوم تجريبية',
          orderIndex: 1,
        },
        {
          levelCode: '1AS',
          sourceStreamCode: 'ST',
          type: 'STREAM',
          targetStreamId: STREAM_ID.TM!,
          targetSpecialtyId: SPECIALTY_ID.ENG_CIV!,
          nameAr: 'هندسة مدنية — تابعة لشعبة الهندسة',
          orderIndex: 2,
        },
        {
          levelCode: '1AS',
          sourceStreamCode: 'ST',
          type: 'STREAM',
          targetStreamId: STREAM_ID.TM!,
          targetSpecialtyId: SPECIALTY_ID.ENG_ELEC!,
          nameAr: 'هندسة كهربائية — تابعة لشعبة الهندسة',
          orderIndex: 3,
        },
        {
          levelCode: '1AS',
          sourceStreamCode: 'L',
          type: 'STREAM',
          targetStreamId: STREAM_ID.LE!,
          targetSpecialtyId: SPECIALTY_ID.LE_DE!,
          nameAr: 'اللغة الألمانية — تابعة لشعبة لغات أجنبية',
          orderIndex: 4,
        },
        {
          levelCode: '1AS',
          sourceStreamCode: 'ST',
          type: 'VOCATIONAL_TRAINING',
          targetStreamId: null,
          targetSpecialtyId: null,
          nameAr: 'التكوين المهني',
          orderIndex: 5,
        },
      ])
      .returning();

    seOptionId = inserted[0]!.id;
    tmCivOptionId = inserted[1]!.id;
    tmElecOptionId = inserted[2]!.id;
    leDeOptionId = inserted[3]!.id;
    vocOptionId = inserted[4]!.id;
  });

  it('upserts profile threshold and subjects transactionally and bumps updatedAt', async () => {
    const first = await service.upsertProfile(seOptionId, {
      defaultThreshold: 12.5,
      subjects: [
        { subjectCode: 'SVT', coefficient: 5 },
        { subjectCode: 'MATH', coefficient: 4 },
      ],
    });

    expect(first.optionId).toBe(seOptionId);
    expect(first.defaultThreshold).toBe(12.5);
    expect(first.subjects).toEqual([
      { subjectCode: 'SVT', subjectNameAr: 'علوم الطبيعة والحياة', coefficient: 5, threshold: null },
      { subjectCode: 'MATH', subjectNameAr: 'الرياضيات', coefficient: 4, threshold: null },
    ]);

    const firstUpdatedAt = new Date(first.updatedAt).getTime();
    await new Promise((r) => setTimeout(r, 15));

    // Replace subjects and update threshold (including subject threshold)
    const second = await service.upsertProfile(seOptionId, {
      defaultThreshold: 13.0,
      subjects: [{ subjectCode: 'PHY', coefficient: 4, threshold: 10.5 }],
    });

    expect(second.defaultThreshold).toBe(13.0);
    expect(second.subjects).toEqual([
      { subjectCode: 'PHY', subjectNameAr: 'العلوم الفيزيائية والتكنولوجيا', coefficient: 4, threshold: 10.5 },
    ]);
    expect(new Date(second.updatedAt).getTime()).toBeGreaterThan(firstUpdatedAt);

    // Ensure old subjects were replaced, not appended
    const dbSubjects = await db
      .select()
      .from(streamProfileSubjects)
      .where(eq(streamProfileSubjects.optionId, seOptionId));
    expect(dbSubjects).toHaveLength(1);
    expect(dbSubjects[0]!.subjectCode).toBe('PHY');

    // Rolls back all changes if subject FK/validation fails inside transaction
    await expect(
      service.upsertProfile(seOptionId, {
        defaultThreshold: 10.0,
        subjects: [{ subjectCode: 'UNKNOWN_CODE', coefficient: 3 }],
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.VALIDATION,
      status: 400,
    } satisfies Partial<AppError>);

    const [unchanged] = await db
      .select()
      .from(streamProfiles)
      .where(eq(streamProfiles.optionId, seOptionId));
    expect(Number(unchanged!.defaultThreshold)).toBe(13.0);
  });

  it('rejects vocational option profile creation (400)', async () => {
    await expect(
      service.upsertProfile(vocOptionId, {
        defaultThreshold: 10,
        subjects: [{ subjectCode: 'AR', coefficient: 2 }],
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.VALIDATION,
      status: 400,
    } satisfies Partial<AppError>);

    const rows = await db
      .select()
      .from(streamProfiles)
      .where(eq(streamProfiles.optionId, vocOptionId));
    expect(rows).toHaveLength(0);
  });

  it('throws NOT_FOUND (404) when option does not exist', async () => {
    await expect(
      service.upsertProfile(999999, {
        defaultThreshold: 11,
        subjects: [{ subjectCode: 'MATH', coefficient: 3 }],
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
      status: 404,
    } satisfies Partial<AppError>);
  });

  it('copies sibling specialty profile subjects/coefficients cleanly', async () => {
    await service.upsertProfile(tmCivOptionId, {
      defaultThreshold: 11.5,
      subjects: [
        { subjectCode: 'TECH', coefficient: 4, threshold: 10 },
        { subjectCode: 'MATH', coefficient: 4 },
        { subjectCode: 'PHY', coefficient: 4 },
      ],
    });

    const copied = await service.copyProfileFrom(tmElecOptionId, tmCivOptionId);
    expect(copied.optionId).toBe(tmElecOptionId);
    expect(copied.defaultThreshold).toBe(11.5);
    expect(copied.subjects).toEqual([
      { subjectCode: 'TECH', subjectNameAr: 'التكنولوجيا', coefficient: 4, threshold: 10 },
      { subjectCode: 'MATH', subjectNameAr: 'الرياضيات', coefficient: 4, threshold: null },
      { subjectCode: 'PHY', subjectNameAr: 'العلوم الفيزيائية والتكنولوجيا', coefficient: 4, threshold: null },
    ]);

    // If target already has its own threshold, copying preserves it while replacing subjects/coefficients
    await service.upsertProfile(tmElecOptionId, {
      defaultThreshold: 14.0,
      subjects: [{ subjectCode: 'AR', coefficient: 2 }],
    });
    const copiedPreservingThreshold = await service.copyProfileFrom(tmElecOptionId, tmCivOptionId);
    expect(copiedPreservingThreshold.defaultThreshold).toBe(14.0);
    expect(copiedPreservingThreshold.subjects).toHaveLength(3);
  });

  it('rejects copying from non-sibling specialty or non-specialty stream (400)', async () => {
    await service.upsertProfile(tmCivOptionId, {
      defaultThreshold: 11.5,
      subjects: [{ subjectCode: 'TECH', coefficient: 4 }],
    });

    // Different parent stream (LE vs TM)
    await expect(service.copyProfileFrom(leDeOptionId, tmCivOptionId)).rejects.toMatchObject({
      code: ErrorCode.VALIDATION,
      status: 400,
    } satisfies Partial<AppError>);

    // Target is not a specialty (SE)
    await expect(service.copyProfileFrom(seOptionId, tmCivOptionId)).rejects.toMatchObject({
      code: ErrorCode.VALIDATION,
      status: 400,
    } satisfies Partial<AppError>);

    // Same option id
    await expect(service.copyProfileFrom(tmCivOptionId, tmCivOptionId)).rejects.toMatchObject({
      code: ErrorCode.VALIDATION,
      status: 400,
    } satisfies Partial<AppError>);
  });

  it('lists orientation options joined with stream profiles and subjects', async () => {
    await service.upsertProfile(tmCivOptionId, {
      defaultThreshold: 12,
      subjects: [{ subjectCode: 'TECH', coefficient: 4 }],
    });

    const list = await service.listOptions();
    expect(list).toHaveLength(5);

    const civ = list.find((o) => o.id === tmCivOptionId);
    expect(civ).toMatchObject({
      id: tmCivOptionId,
      levelCode: '1AS',
      sourceStreamCode: 'ST',
      type: 'STREAM',
      targetStreamCode: 'TM',
      targetStreamNameAr: 'الهندسة',
      targetSpecialtyCode: 'ENG_CIV',
      targetSpecialtyNameAr: 'هندسة مدنية',
      profile: {
        optionId: tmCivOptionId,
        defaultThreshold: 12,
        subjects: [{ subjectCode: 'TECH', subjectNameAr: 'التكنولوجيا', coefficient: 4 }],
      },
    });

    const voc = list.find((o) => o.id === vocOptionId);
    expect(voc?.profile).toBeNull();
  });
});
