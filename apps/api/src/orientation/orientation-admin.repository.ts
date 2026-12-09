import { Inject, Injectable } from '@nestjs/common';
import {
  type AdminOrientationOptionView,
  AppError,
  ErrorCode,
  type OrientationOptionUpsertInput,
  type StreamProfileSubjectInput,
  type StreamProfileView,
} from '@oriachad/shared';
import { and, asc, eq, inArray, isNull, ne, type SQL } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  desires,
  orientationOptions,
  orientationOverrides,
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
          threshold: streamProfileSubjects.threshold,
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
        threshold: s.threshold !== null ? Number(s.threshold) : null,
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
        threshold: streamProfileSubjects.threshold,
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
        threshold: s.threshold !== null ? Number(s.threshold) : null,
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
          threshold:
            s.threshold !== null && s.threshold !== undefined ? s.threshold.toFixed(2) : null,
        })),
      );
    }

    const view = await this.findProfileByOptionId(executor, data.optionId);
    if (!view) {
      throw new AppError(ErrorCode.UNKNOWN);
    }
    return view;
  }

  async streamIdByCode(executor: Executor, code: string): Promise<number | null> {
    const [row] = await executor.select({ id: streams.id }).from(streams).where(eq(streams.code, code));
    return row?.id ?? null;
  }

  async streamExists(executor: Executor, streamId: number): Promise<boolean> {
    const [row] = await executor.select({ id: streams.id }).from(streams).where(eq(streams.id, streamId));
    return Boolean(row);
  }

  async findSpecialty(executor: Executor, specialtyId: number): Promise<{ streamId: number; retired: boolean } | null> {
    const [row] = await executor
      .select({ streamId: specialties.streamId, retiredAt: specialties.retiredAt })
      .from(specialties)
      .where(eq(specialties.id, specialtyId));
    return row ? { streamId: row.streamId, retired: row.retiredAt !== null } : null;
  }

  /** Whether the stream has specialties still in the catalogue: they then replace the bare stream. */
  async streamHasActiveSpecialties(executor: Executor, streamId: number): Promise<boolean> {
    const [row] = await executor
      .select({ id: specialties.id })
      .from(specialties)
      .where(and(eq(specialties.streamId, streamId), isNull(specialties.retiredAt)))
      .limit(1);
    return Boolean(row);
  }

  /** Another option of the same level and source stream with the same target (or the same name). */
  async findDuplicate(executor: Executor, input: OrientationOptionUpsertInput, excludeId: number | null): Promise<boolean> {
    const scope: SQL[] = [eq(orientationOptions.levelCode, input.levelCode)];
    scope.push(
      input.sourceStreamCode === null
        ? isNull(orientationOptions.sourceStreamCode)
        : eq(orientationOptions.sourceStreamCode, input.sourceStreamCode),
    );
    if (excludeId !== null) scope.push(ne(orientationOptions.id, excludeId));
    const rows = await executor
      .select({
        type: orientationOptions.type,
        targetStreamId: orientationOptions.targetStreamId,
        targetSpecialtyId: orientationOptions.targetSpecialtyId,
        nameAr: orientationOptions.nameAr,
      })
      .from(orientationOptions)
      .where(and(...scope));
    return rows.some(
      (r) =>
        r.nameAr.trim() === input.nameAr ||
        (input.type === 'STREAM' &&
          r.type === 'STREAM' &&
          r.targetStreamId === input.targetStreamId &&
          r.targetSpecialtyId === input.targetSpecialtyId),
    );
  }

  /** Whether any adviser's wishes or overrides point to the option. */
  async isOptionInUse(executor: Executor, optionId: number): Promise<boolean> {
    const [[wish], [override]] = await Promise.all([
      executor.select({ id: desires.id }).from(desires).where(eq(desires.optionId, optionId)).limit(1),
      executor
        .select({ id: orientationOverrides.id })
        .from(orientationOverrides)
        .where(eq(orientationOverrides.optionId, optionId))
        .limit(1),
    ]);
    return Boolean(wish ?? override);
  }

  async insertOption(executor: Executor, input: OrientationOptionUpsertInput): Promise<number> {
    const [row] = await executor
      .insert(orientationOptions)
      .values({
        levelCode: input.levelCode,
        sourceStreamCode: input.sourceStreamCode,
        type: input.type,
        targetStreamId: input.targetStreamId,
        targetSpecialtyId: input.targetSpecialtyId,
        nameAr: input.nameAr,
        orderIndex: input.orderIndex,
      })
      .returning();
    if (!row) throw new AppError(ErrorCode.UNKNOWN);
    return row.id;
  }

  async updateOption(executor: Executor, optionId: number, input: OrientationOptionUpsertInput): Promise<void> {
    await executor
      .update(orientationOptions)
      .set({
        levelCode: input.levelCode,
        sourceStreamCode: input.sourceStreamCode,
        type: input.type,
        targetStreamId: input.targetStreamId,
        targetSpecialtyId: input.targetSpecialtyId,
        nameAr: input.nameAr,
        orderIndex: input.orderIndex,
      })
      .where(eq(orientationOptions.id, optionId));
  }

  /** A vocational option has no profile: switching an option away from STREAM drops it (subjects cascade). */
  async deleteProfile(executor: Executor, optionId: number): Promise<void> {
    await executor.delete(streamProfiles).where(eq(streamProfiles.optionId, optionId));
  }

  /** Deletes the option; its profile and profile subjects cascade. */
  async deleteOption(executor: Executor, optionId: number): Promise<void> {
    await executor.delete(orientationOptions).where(eq(orientationOptions.id, optionId));
  }

  async findOptionView(executor: Executor, optionId: number): Promise<AdminOrientationOptionView | null> {
    const all = await this.listOptionsWithProfiles(executor);
    return all.find((o) => o.id === optionId) ?? null;
  }
}
