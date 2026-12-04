import { Injectable } from '@nestjs/common';
import {
  AppError,
  detectSpecialty,
  ErrorCode,
  SPECIALTY_LEVELS,
  type SpecialtyNotice,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import type { Executor } from '../db/client';
import {
  type ClassSpecialtyBatchUpdate,
  ClassSpecialtyRepository,
  type OfferedSpecialtyRow,
} from './class-specialty.repository';

interface ClassSpecialtyAssignment {
  classId: number;
  specialtyId: number | null;
  pendingSpecialtyId: number | null;
}

function isSpecialtyLevel(levelCode: string): boolean {
  return (SPECIALTY_LEVELS as readonly string[]).includes(levelCode);
}

function formatUnofferedNoticeMessage(specialtyNameAr: string, classCode: string): string {
  return `التخصص «${specialtyNameAr}» (القسم ${classCode}) غير موجود في التخصصات المتوفرة في المؤسسة، يجب إضافته`;
}

function buildSingleOfferByStream(offered: OfferedSpecialtyRow[]): Map<string, number> {
  const counts = new Map<string, number[]>();
  for (const item of offered) {
    const list = counts.get(item.streamCode) ?? [];
    list.push(item.id);
    counts.set(item.streamCode, list);
  }
  const single = new Map<string, number>();
  for (const [streamCode, ids] of counts.entries()) {
    if (ids.length === 1) {
      single.set(streamCode, ids[0]!);
    }
  }
  return single;
}

function buildBatchUpdates(assignments: ClassSpecialtyAssignment[]): ClassSpecialtyBatchUpdate[] {
  const grouped = new Map<string, ClassSpecialtyBatchUpdate>();
  for (const a of assignments) {
    const key = `${a.specialtyId ?? 'null'}:${a.pendingSpecialtyId ?? 'null'}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.classIds.push(a.classId);
    } else {
      grouped.set(key, {
        classIds: [a.classId],
        specialtyId: a.specialtyId,
        pendingSpecialtyId: a.pendingSpecialtyId,
      });
    }
  }
  return Array.from(grouped.values());
}

@Injectable()
export class ClassSpecialtyService {
  constructor(private readonly repo: ClassSpecialtyRepository) {}

  async resolveForClasses(
    tx: Executor,
    scope: OwnerScope,
    entries: Array<{ classId: number; rawLabel: string }>,
  ): Promise<SpecialtyNotice[]> {
    const uniqueEntries = new Map<number, string>();
    for (const entry of entries) {
      if (!uniqueEntries.has(entry.classId)) {
        uniqueEntries.set(entry.classId, entry.rawLabel);
      }
    }
    if (uniqueEntries.size === 0) return [];

    const classIds = Array.from(uniqueEntries.keys());
    const [catalogue, offered, targetClasses] = await Promise.all([
      this.repo.findActiveCatalogue(tx),
      this.repo.findAdviserOfferedSpecialties(tx, scope),
      this.repo.findOwnedClassesForResolution(tx, scope, classIds),
    ]);

    const offeredIds = new Set(offered.map((o) => o.id));
    const singleOfferByStream = buildSingleOfferByStream(offered);
    const classById = new Map(targetClasses.map((c) => [c.id, c]));

    const assignments: ClassSpecialtyAssignment[] = [];
    const notices: SpecialtyNotice[] = [];

    for (const [classId, rawLabel] of uniqueEntries.entries()) {
      const cls = classById.get(classId);
      if (!cls || cls.specialtyId !== null || !isSpecialtyLevel(cls.levelCode)) {
        continue;
      }

      const detected = detectSpecialty(rawLabel, catalogue, cls.streamCode);
      if (detected) {
        if (offeredIds.has(detected.id)) {
          assignments.push({
            classId: cls.id,
            specialtyId: detected.id,
            pendingSpecialtyId: null,
          });
        } else {
          if (cls.pendingSpecialtyId !== detected.id) {
            assignments.push({
              classId: cls.id,
              specialtyId: null,
              pendingSpecialtyId: detected.id,
            });
          }
          notices.push({
            classId: cls.id,
            classCode: cls.code,
            specialtyId: detected.id,
            specialtyNameAr: detected.nameAr,
            messageAr: formatUnofferedNoticeMessage(detected.nameAr, cls.code),
          });
        }
        continue;
      }

      const singleOfferId = cls.streamCode ? (singleOfferByStream.get(cls.streamCode) ?? null) : null;
      if (singleOfferId !== null) {
        assignments.push({
          classId: cls.id,
          specialtyId: singleOfferId,
          pendingSpecialtyId: null,
        });
      }
    }

    if (assignments.length > 0) {
      await this.repo.batchUpdateClassSpecialties(tx, scope, buildBatchUpdates(assignments));
    }

    return notices;
  }

  async fillFromOffer(tx: Executor, scope: OwnerScope): Promise<number> {
    const [offered, targetClasses] = await Promise.all([
      this.repo.findAdviserOfferedSpecialties(tx, scope),
      this.repo.findOwnedClassesForResolution(tx, scope),
    ]);

    const offeredIds = new Set(offered.map((o) => o.id));
    const singleOfferByStream = buildSingleOfferByStream(offered);
    const assignments: ClassSpecialtyAssignment[] = [];

    for (const cls of targetClasses) {
      if (cls.specialtyId !== null || !isSpecialtyLevel(cls.levelCode)) {
        continue;
      }

      if (cls.pendingSpecialtyId !== null && offeredIds.has(cls.pendingSpecialtyId)) {
        assignments.push({
          classId: cls.id,
          specialtyId: cls.pendingSpecialtyId,
          pendingSpecialtyId: null,
        });
        continue;
      }

      const singleOfferId = cls.streamCode ? (singleOfferByStream.get(cls.streamCode) ?? null) : null;
      if (singleOfferId !== null) {
        assignments.push({
          classId: cls.id,
          specialtyId: singleOfferId,
          pendingSpecialtyId: null,
        });
      }
    }

    if (assignments.length > 0) {
      await this.repo.batchUpdateClassSpecialties(tx, scope, buildBatchUpdates(assignments));
    }

    return assignments.length;
  }

  async assertCanAssignSpecialty(
    tx: Executor,
    scope: OwnerScope,
    classId: number,
    specialtyId: number,
  ): Promise<void> {
    const cls = await this.repo.findOwnedClassSpecialtyContext(tx, scope, classId);
    if (!cls) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    if (!isSpecialtyLevel(cls.levelCode)) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'specialtyId' });
    }

    const offered = await this.repo.findOfferedSpecialtyForAdviser(tx, scope, specialtyId);
    if (!offered || offered.streamCode !== cls.streamCode) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'specialtyId' });
    }
  }
}
