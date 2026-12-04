import { Injectable } from '@nestjs/common';
import {
  type ArchiveClassInput,
  AppError,
  type ClassDetail,
  type ClassRow,
  type CreateClassInput,
  ErrorCode,
  type PatchClassInput,
  parseClassCode,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { AuditService } from '../common/audit.service';
import type { Executor } from '../db/client';
import { UnitOfWork } from '../db/unit-of-work';
import { ClassSpecialtyService } from './class-specialty.service';
import { ClassesRepository } from './classes.repository';

@Injectable()
export class ClassesService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: ClassesRepository,
    private readonly classSpecialty: ClassSpecialtyService,
    private readonly audit: AuditService,
  ) {}

  ensureClasses(
    tx: Executor,
    scope: OwnerScope,
    codes: string[],
  ): Promise<Map<string, number>> {
    return this.repo.ensureClasses(tx, scope, codes);
  }

  async create(scope: OwnerScope, input: CreateClassInput): Promise<ClassRow> {
    const parsed = parseClassCode(input.code.trim());
    if (!parsed) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'code', message: 'رمز القسم غير صالح' });
    }

    const existing = await this.repo.findActiveClassByCode(this.repo.executor, scope, parsed.code);
    if (existing) {
      throw new AppError(ErrorCode.CONFLICT, { field: 'code', message: 'هذا القسم مسجل بالفعل' });
    }

    const id = await this.uow.execute(async (tx) => {
      const map = await this.repo.ensureClasses(tx, scope, [parsed.code]);
      const createdId = map.get(parsed.code);
      if (!createdId) {
        throw new AppError(ErrorCode.UNKNOWN, { message: 'فشل إنشاء القسم' });
      }
      await this.classSpecialty.resolveForClasses(tx, scope, [
        { classId: createdId, rawLabel: input.code },
      ]);
      return createdId;
    });

    const rows = await this.list(scope, { q: parsed.code });
    const created = rows.find((r) => r.id === id);
    if (!created) {
      throw new AppError(ErrorCode.UNKNOWN, { message: 'فشل استرجاع بيانات القسم بعد إنشائه' });
    }
    return created;
  }

  list(
    scope: OwnerScope,
    filters?: {
      level?: string;
      q?: string;
      hasStudents?: boolean;
      hasRepeaters?: boolean;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ): Promise<ClassRow[]> {
    return this.repo.listRows(this.repo.executor, scope, filters);
  }

  async get(scope: OwnerScope, id: number): Promise<ClassDetail> {
    const detail = await this.repo.findDetailById(this.repo.executor, scope, id);
    if (!detail) throw new AppError(ErrorCode.NOT_FOUND);
    return detail;
  }

  async update(scope: OwnerScope, id: number, input: PatchClassInput): Promise<ClassDetail> {
    if (!(await this.repo.existsInSelectedYear(this.repo.executor, scope, id))) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const updates: Parameters<ClassesRepository['updateOwnedClass']>[3] = {};
    if (input.headTeacherProfessorId !== undefined) {
      updates.headTeacherProfessorId = input.headTeacherProfessorId;
    }
    if (input.presidentStudentId !== undefined) {
      if (
        input.presidentStudentId !== null &&
        !(await this.repo.isActiveStudentInClass(
          this.repo.executor,
          scope,
          id,
          input.presidentStudentId,
        ))
      ) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
      updates.presidentStudentId = input.presidentStudentId;
    }
    if (input.breakSlots !== undefined) {
      updates.breakSlots = input.breakSlots;
    }
    if (input.specialtyId !== undefined) {
      if (input.specialtyId !== null) {
        await this.classSpecialty.assertCanAssignSpecialty(
          this.repo.executor,
          scope,
          id,
          input.specialtyId,
        );
      }
      updates.specialtyId = input.specialtyId;
      updates.pendingSpecialtyId = null;
    }

    if (Object.keys(updates).length > 0) {
      await this.repo.updateOwnedClass(this.repo.executor, scope, id, updates);
    }

    return this.get(scope, id);
  }

  async archive(scope: OwnerScope, id: number, input: ArchiveClassInput): Promise<{ ok: true }> {
    await this.uow.execute(async (tx) => {
      if (!(await this.repo.existsInSelectedYear(tx, scope, id))) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }

      if (await this.repo.hasActiveEnrolledStudents(tx, scope, id)) {
        if (!input.moveStudentsTo) {
          throw new AppError(ErrorCode.CLASS_HAS_STUDENTS);
        }
        const destCls = await this.repo.findActiveUnarchivedInYear(tx, scope, input.moveStudentsTo);
        if (!destCls) throw new AppError(ErrorCode.NOT_FOUND);

        await this.repo.moveEnrollments(tx, scope.yearId, id, destCls.id);
      }

      await this.repo.updateOwnedClass(tx, scope, id, { archivedAt: new Date() });
      await this.audit.record(tx, {
        actorUserId: scope.adviserId,
        action: 'CLASS_ARCHIVED',
        targetType: 'class',
        targetId: String(id),
        meta: input.moveStudentsTo
          ? JSON.stringify({ moveStudentsTo: input.moveStudentsTo })
          : null,
      });
    });

    return { ok: true };
  }
}
