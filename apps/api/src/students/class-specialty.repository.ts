import { Injectable } from '@nestjs/common';
import type { SpecialtyRef } from '@oriachad/shared';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Executor } from '../db/client';
import { adviserSpecialties, classes, levels, specialties, streams } from '../db/schema/index';

export interface ClassResolutionRow {
  id: number;
  code: string;
  levelCode: string;
  streamCode: string | null;
  specialtyId: number | null;
  pendingSpecialtyId: number | null;
}

export interface OfferedSpecialtyRow {
  id: number;
  streamCode: string;
}

export interface ClassSpecialtyBatchUpdate {
  classIds: number[];
  specialtyId: number | null;
  pendingSpecialtyId: number | null;
}

@Injectable()
export class ClassSpecialtyRepository {
  async findActiveCatalogue(executor: Executor): Promise<SpecialtyRef[]> {
    return executor
      .select({
        id: specialties.id,
        code: specialties.code,
        streamCode: streams.code,
        nameAr: specialties.nameAr,
        nameVariants: specialties.nameVariants,
      })
      .from(specialties)
      .innerJoin(streams, eq(streams.id, specialties.streamId))
      .where(isNull(specialties.retiredAt));
  }

  async findAdviserOfferedSpecialties(
    executor: Executor,
    scope: OwnerScope,
  ): Promise<OfferedSpecialtyRow[]> {
    return executor
      .select({
        id: specialties.id,
        streamCode: streams.code,
      })
      .from(adviserSpecialties)
      .innerJoin(specialties, eq(specialties.id, adviserSpecialties.specialtyId))
      .innerJoin(streams, eq(streams.id, specialties.streamId))
      .where(and(eq(adviserSpecialties.adviserId, scope.adviserId), isNull(specialties.retiredAt)));
  }

  async findOwnedClassesForResolution(
    executor: Executor,
    scope: OwnerScope,
    classIds?: number[],
  ): Promise<ClassResolutionRow[]> {
    const conditions = [
      eq(classes.adviserId, scope.adviserId),
      eq(classes.schoolYearId, scope.yearId),
      isNull(classes.archivedAt),
    ];
    if (classIds && classIds.length > 0) {
      conditions.push(inArray(classes.id, classIds));
    }

    return executor
      .select({
        id: classes.id,
        code: classes.code,
        levelCode: levels.code,
        streamCode: streams.code,
        specialtyId: classes.specialtyId,
        pendingSpecialtyId: classes.pendingSpecialtyId,
      })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.streamId))
      .where(and(...conditions));
  }

  async findOwnedClassSpecialtyContext(
    executor: Executor,
    scope: OwnerScope,
    classId: number,
  ): Promise<{ id: number; levelCode: string; streamCode: string | null } | null> {
    const [row] = await executor
      .select({
        id: classes.id,
        levelCode: levels.code,
        streamCode: streams.code,
      })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.streamId))
      .where(
        and(
          eq(classes.id, classId),
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
        ),
      )
      .limit(1);

    return row ?? null;
  }

  async findOfferedSpecialtyForAdviser(
    executor: Executor,
    scope: OwnerScope,
    specialtyId: number,
  ): Promise<OfferedSpecialtyRow | null> {
    const [row] = await executor
      .select({
        id: specialties.id,
        streamCode: streams.code,
      })
      .from(adviserSpecialties)
      .innerJoin(specialties, eq(specialties.id, adviserSpecialties.specialtyId))
      .innerJoin(streams, eq(streams.id, specialties.streamId))
      .where(
        and(
          eq(adviserSpecialties.adviserId, scope.adviserId),
          eq(specialties.id, specialtyId),
          isNull(specialties.retiredAt),
        ),
      )
      .limit(1);

    return row ?? null;
  }

  async batchUpdateClassSpecialties(
    executor: Executor,
    scope: OwnerScope,
    updates: ClassSpecialtyBatchUpdate[],
  ): Promise<void> {
    for (const group of updates) {
      if (group.classIds.length === 0) continue;
      await executor
        .update(classes)
        .set({
          specialtyId: group.specialtyId,
          pendingSpecialtyId: group.pendingSpecialtyId,
        })
        .where(
          and(
            eq(classes.adviserId, scope.adviserId),
            eq(classes.schoolYearId, scope.yearId),
            inArray(classes.id, group.classIds),
          ),
        );
    }
  }
}
