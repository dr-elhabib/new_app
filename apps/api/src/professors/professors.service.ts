import { Injectable } from '@nestjs/common';
import {
  AppError,
  type CreateProfessorInput,
  ErrorCode,
  normalizeName,
  type PatchProfessorInput,
  type ProfessorRow,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { UnitOfWork } from '../db/unit-of-work';
import { ProfessorsRepository } from './professors.repository';

@Injectable()
export class ProfessorsService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: ProfessorsRepository,
  ) {}

  async create(scope: OwnerScope, input: CreateProfessorInput): Promise<ProfessorRow> {
    const fullName = input.fullName.trim();
    if (!fullName) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'fullName', message: 'اسم الأستاذ مطلوب' });
    }
    const normalizedName = normalizeName(fullName);
    const subjectCode = input.subjectCode.trim();

    const profId = await this.uow.execute(async (tx) => {
      const existing = await this.repo.findByIdentity(
        tx,
        scope.adviserId,
        normalizedName,
        subjectCode,
      );

      let id: number;
      if (existing) {
        id = existing.id;
        await this.repo.updateProfessor(tx, id, {
          fullName,
          phone: input.phone || null,
          email: input.email || null,
          updatedAt: new Date(),
        });
      } else {
        const newProf = await this.repo.insertProfessor(tx, {
          adviserId: scope.adviserId,
          fullName,
          normalizedName,
          subjectCode,
          phone: input.phone || null,
          email: input.email || null,
        });
        id = newProf.id;
      }

      await this.repo.upsertProfessorYear(
        tx,
        id,
        scope.yearId,
        {
          isActive: input.isActive ?? true,
          isCoordinator: input.isCoordinator ?? false,
          freeSlots: [],
        },
        {
          isActive: input.isActive ?? true,
          isCoordinator: input.isCoordinator ?? false,
          updatedAt: new Date(),
        },
      );

      if (input.classIds && input.classIds.length > 0) {
        await this.assignClassesInTx(tx, scope, id, subjectCode, input.classIds);
      }

      return id;
    });

    return this.get(scope, profId);
  }

  list(
    scope: OwnerScope,
    query?: {
      subject?: string;
      active?: boolean;
      q?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ): Promise<{ items: ProfessorRow[]; total: number }> {
    return this.repo.listRows(this.repo.executor, scope, query);
  }

  async get(scope: OwnerScope, id: number): Promise<ProfessorRow> {
    const row = await this.repo.getRow(this.repo.executor, scope, id);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, { field: 'id' });
    return row;
  }

  async update(scope: OwnerScope, id: number, input: PatchProfessorInput): Promise<ProfessorRow> {
    await this.uow.execute(async (tx) => {
      const prof = await this.repo.findOwnedById(tx, scope, id);
      if (!prof) throw new AppError(ErrorCode.NOT_FOUND, { field: 'id' });

      const profUpdates: Parameters<ProfessorsRepository['updateProfessor']>[2] = {};
      if (input.fullName !== undefined) {
        profUpdates.fullName = input.fullName.trim();
        profUpdates.normalizedName = normalizeName(input.fullName.trim());
      }
      if (input.phone !== undefined) profUpdates.phone = input.phone?.trim() || null;
      if (input.email !== undefined) profUpdates.email = input.email?.trim() || null;
      if (Object.keys(profUpdates).length > 0) {
        profUpdates.updatedAt = new Date();
        await this.repo.updateProfessor(tx, id, profUpdates);
      }

      const yearUpdates: Parameters<ProfessorsRepository['upsertProfessorYear']>[4] = {};
      if (input.isActive !== undefined) yearUpdates.isActive = input.isActive;
      if (input.isCoordinator !== undefined) yearUpdates.isCoordinator = input.isCoordinator;
      if (input.freeSlots !== undefined) yearUpdates.freeSlots = input.freeSlots;

      if (Object.keys(yearUpdates).length > 0) {
        yearUpdates.updatedAt = new Date();
        await this.repo.upsertProfessorYear(
          tx,
          id,
          scope.yearId,
          {
            isActive: input.isActive ?? true,
            isCoordinator: input.isCoordinator ?? false,
            freeSlots: input.freeSlots ?? [],
          },
          yearUpdates,
        );
      }
    });

    return this.get(scope, id);
  }

  async assignClasses(scope: OwnerScope, professorId: number, classIds: number[]): Promise<void> {
    await this.uow.execute(async (tx) => {
      const prof = await this.repo.findOwnedById(tx, scope, professorId);
      if (!prof) throw new AppError(ErrorCode.NOT_FOUND, { field: 'id' });
      await this.assignClassesInTx(tx, scope, prof.id, prof.subjectCode, classIds);
    });
  }

  private async assignClassesInTx(
    tx: Parameters<ProfessorsRepository['replaceAssignments']>[0],
    scope: OwnerScope,
    professorId: number,
    subjectCode: string,
    classIds: number[],
  ): Promise<void> {
    if (classIds.length > 0) {
      const ownedSet = await this.repo.findOwnedClassIdsInYear(tx, scope, classIds);
      const missing = classIds.find((cid) => !ownedSet.has(cid));
      if (missing !== undefined) {
        throw new AppError(ErrorCode.NOT_FOUND, { field: 'classIds', details: { classId: missing } });
      }

      const conflicts = await this.repo.findConflictingClassIds(
        tx,
        professorId,
        subjectCode,
        scope.yearId,
        classIds,
      );
      if (conflicts.length > 0) {
        throw new AppError(ErrorCode.CONFLICT, {
          field: 'classIds',
          details: { classId: conflicts[0] },
        });
      }
    }

    await this.repo.replaceAssignments(tx, professorId, subjectCode, scope.yearId, classIds);
  }

  assignmentsFor(
    scope: OwnerScope,
    yearId: number,
  ): Promise<{ professorId: number; classId: number; subjectCode: string }[]> {
    return this.repo.assignmentsFor(this.repo.executor, scope, yearId);
  }
}
