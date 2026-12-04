import { Inject, Injectable } from '@nestjs/common';
import {
  type AdminOrientationOptionView,
  AppError,
  ErrorCode,
  type StreamProfileSubjectInput,
  type StreamProfileView,
} from '@oriachad/shared';
import { asc, eq, inArray } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  orientationOptions,
  type OrientationOptionRow,
  specialties,
  streamProfiles,
  streamProfileSubjects,
  streams,
  subjects,
} from '../db/schema/index';

type ProfileSubjectItem = StreamProfileView['subjects'][number];

function toStreamProfileView(
  optionId: number,
  defaultThreshold: string,
  updatedAt: Date,
  subjectRows: ProfileSubjectItem[],
): StreamProfileView {
  return {
    optionId,
    defaultThreshold: Number(defaultThreshold),
    subjects: subjectRows,
    updatedAt: updatedAt.toISOString(),
  };
}

@Injectable()
export class OrientationAdminRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async listOptionsWithProfiles(executor: Executor = this.db): Promise<AdminOrientationOptionView[]> {
    const [optionRows, subjectRows] = await Promise.all([
      executor
        .select({
          id: orientationOptions.id,
          levelCode: orientationOptions.levelCode,
          sourceStreamCode: orientationOptions.sourceStreamCode,
          type: orientationOptions.type,
          targetStreamId: orientationOptions.targetStreamId,
          targetSpecialtyId: orientationOptions.targetSpecialtyId,
          nameAr: orientationOptions.nameAr,
          orderIndex: orientationOptions.orderIndex,
          targetStreamCode: streams.code,
          targetStreamNameAr: streams.nameAr,
          targetSpecialtyCode: specialties.code,
          targetSpecialtyNameAr: specialties.nameAr,
          profileThreshold: streamProfiles.defaultThreshold,
          profileUpdatedAt: streamProfiles.updatedAt,
        })
        .from(orientationOptions)
        .leftJoin(streams, eq(streams.id, orientationOptions.targetStreamId))
        .leftJoin(specialties, eq(specialties.id, orientationOptions.targetSpecialtyId))
        .leftJoin(streamProfiles, eq(streamProfiles.optionId, orientationOptions.id))
        .orderBy(
          asc(orientationOptions.levelCode),
          asc(orientationOptions.sourceStreamCode),
          asc(orientationOptions.orderIndex),
          asc(orientationOptions.id),
        ),
      executor
        .select({
          optionId: streamProfileSubjects.optionId,
          subjectCode: streamProfileSubjects.subjectCode,
          subjectNameAr: subjects.nameAr,
          coefficient: streamProfileSubjects.coefficient,
        })
        .from(streamProfileSubjects)
        .innerJoin(subjects, eq(subjects.code, streamProfileSubjects.subjectCode))
        .orderBy(asc(streamProfileSubjects.id)),
    ]);

    const subjectsByOption = new Map<number, ProfileSubjectItem[]>();
    for (const s of subjectRows) {
      const list = subjectsByOption.get(s.optionId) ?? [];
      list.push({
        subjectCode: s.subjectCode,
        subjectNameAr: s.subjectNameAr,
        coefficient: Number(s.coefficient),
      });
      subjectsByOption.set(s.optionId, list);
    }

    return optionRows.map((row) => ({
      id: row.id,
      levelCode: row.levelCode,
      sourceStreamCode: row.sourceStreamCode,
      type: row.type,
      targetStreamId: row.targetStreamId,
      targetSpecialtyId: row.targetSpecialtyId,
      nameAr: row.nameAr,
      orderIndex: row.orderIndex,
      targetStreamCode: row.targetStreamCode ?? null,
      targetStreamNameAr: row.targetStreamNameAr ?? null,
      targetSpecialtyCode: row.targetSpecialtyCode ?? null,
      targetSpecialtyNameAr: row.targetSpecialtyNameAr ?? null,
      profile:
        row.profileThreshold !== null && row.profileUpdatedAt !== null
          ? toStreamProfileView(
              row.id,
              row.profileThreshold,
              row.profileUpdatedAt,
              subjectsByOption.get(row.id) ?? [],
            )
          : null,
    }));
  }

  async findOptionById(
    executor: Executor = this.db,
    optionId: number,
  ): Promise<OrientationOptionRow | null> {
    const [row] = await executor
      .select()
      .from(orientationOptions)
      .where(eq(orientationOptions.id, optionId))
      .limit(1);

    return row ?? null;
  }

  async findProfileByOptionId(
    executor: Executor = this.db,
    optionId: number,
  ): Promise<StreamProfileView | null> {
    const [profileRow] = await executor
      .select()
      .from(streamProfiles)
      .where(eq(streamProfiles.optionId, optionId))
      .limit(1);

    if (!profileRow) return null;

    const subjectRows = await executor
      .select({
        subjectCode: streamProfileSubjects.subjectCode,
        subjectNameAr: subjects.nameAr,
        coefficient: streamProfileSubjects.coefficient,
      })
      .from(streamProfileSubjects)
      .innerJoin(subjects, eq(subjects.code, streamProfileSubjects.subjectCode))
      .where(eq(streamProfileSubjects.optionId, optionId))
      .orderBy(asc(streamProfileSubjects.id));

    return toStreamProfileView(
      profileRow.optionId,
      profileRow.defaultThreshold,
      profileRow.updatedAt,
      subjectRows.map((s) => ({
        subjectCode: s.subjectCode,
        subjectNameAr: s.subjectNameAr,
        coefficient: Number(s.coefficient),
      })),
    );
  }

  async findExistingSubjectCodes(
    executor: Executor = this.db,
    codes: string[],
  ): Promise<Set<string>> {
    if (codes.length === 0) return new Set();
    const rows = await executor
      .select({ code: subjects.code })
      .from(subjects)
      .where(inArray(subjects.code, codes));
    return new Set(rows.map((r) => r.code));
  }

  async upsertProfileAndSubjects(
    executor: Executor,
    data: {
      optionId: number;
      defaultThreshold: number;
      subjects: StreamProfileSubjectInput[];
      updatedAt: Date;
    },
  ): Promise<StreamProfileView> {
    const thresholdStr = data.defaultThreshold.toFixed(2);
    await executor
      .insert(streamProfiles)
      .values({
        optionId: data.optionId,
        defaultThreshold: thresholdStr,
        updatedAt: data.updatedAt,
      })
      .onConflictDoUpdate({
        target: streamProfiles.optionId,
        set: {
          defaultThreshold: thresholdStr,
          updatedAt: data.updatedAt,
        },
      });

    await executor
      .delete(streamProfileSubjects)
      .where(eq(streamProfileSubjects.optionId, data.optionId));

    if (data.subjects.length > 0) {
      await executor.insert(streamProfileSubjects).values(
        data.subjects.map((s) => ({
          optionId: data.optionId,
          subjectCode: s.subjectCode,
          coefficient: s.coefficient,
        })),
      );
    }

    const view = await this.findProfileByOptionId(executor, data.optionId);
    if (!view) {
      throw new AppError(ErrorCode.UNKNOWN);
    }
    return view;
  }
}
