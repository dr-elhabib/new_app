import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  type CreateProfessorInput,
  ErrorCode,
  normalizeName,
  type PatchProfessorInput,
  type ProfessorRow,
  type SchoolSlot,
} from '@oriachad/shared';
import { and, eq, ilike, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  classes,
  professorAssignments,
  professors,
  professorYears,
} from '../db/schema/index';
import type { OwnerScope } from '../access/scope';

@Injectable()
export class ProfessorsService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async create(scope: OwnerScope, input: CreateProfessorInput): Promise<ProfessorRow> {
    const fullName = input.fullName.trim();
    if (!fullName) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'fullName', message: 'اسم الأستاذ مطلوب' });
    }
    const normalizedName = normalizeName(fullName);
    const subjectCode = input.subjectCode.trim();

    // 1. Check or insert professor by (adviserId, normalizedName, subjectCode)
    const [existingProf] = await this.db
      .select({ id: professors.id })
      .from(professors)
      .where(
        and(
          eq(professors.adviserId, scope.adviserId),
          eq(professors.normalizedName, normalizedName),
          eq(professors.subjectCode, subjectCode),
        ),
      );

    let profId: number;
    if (existingProf) {
      profId = existingProf.id;
      await this.db
        .update(professors)
        .set({
          fullName,
          phone: input.phone || null,
          email: input.email || null,
          updatedAt: new Date(),
        })
        .where(eq(professors.id, profId));
    } else {
      const [newProf] = await this.db
        .insert(professors)
        .values({
          adviserId: scope.adviserId,
          fullName,
          normalizedName,
          subjectCode,
          phone: input.phone || null,
          email: input.email || null,
        })
        .returning();
      profId = newProf!.id;
    }

    // 2. Insert/update professorYears
    await this.db
      .insert(professorYears)
      .values({
        professorId: profId,
        schoolYearId: scope.yearId,
        isActive: input.isActive ?? true,
        isCoordinator: input.isCoordinator ?? false,
        freeSlots: [],
      })
      .onConflictDoUpdate({
        target: [professorYears.professorId, professorYears.schoolYearId],
        set: {
          isActive: input.isActive ?? true,
          isCoordinator: input.isCoordinator ?? false,
          updatedAt: new Date(),
        },
      });

    // 3. Assign classes if provided
    if (input.classIds && input.classIds.length > 0) {
      await this.assignClasses(scope, profId, input.classIds);
    }

    return this.get(scope, profId);
  }

  async list(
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
    const conditions = [eq(professors.adviserId, scope.adviserId)];
    if (query?.subject) {
      conditions.push(eq(professors.subjectCode, query.subject));
    }
    if (query?.q) {
      const q = query.q.trim();
      conditions.push(
        or(
          ilike(professors.fullName, `%${q}%`),
          ilike(professors.normalizedName, `%${normalizeName(q)}%`),
        )!,
      );
    }

    const profList = await this.db
      .select()
      .from(professors)
      .where(and(...conditions));

    if (profList.length === 0) return { items: [], total: 0 };

    const profIds = profList.map((p) => p.id);

    const pyList = await this.db
      .select()
      .from(professorYears)
      .where(
        and(
          inArray(professorYears.professorId, profIds),
          eq(professorYears.schoolYearId, scope.yearId),
        ),
      );
    const pyMap = new Map(pyList.map((py) => [py.professorId, py]));

    const assignments = await this.db
      .select({
        professorId: professorAssignments.professorId,
        code: classes.code,
      })
      .from(professorAssignments)
      .innerJoin(classes, eq(classes.id, professorAssignments.classId))
      .where(
        and(
          inArray(professorAssignments.professorId, profIds),
          eq(professorAssignments.schoolYearId, scope.yearId),
          isNull(classes.archivedAt),
        ),
      );

    const classCodesByProf = new Map<number, string[]>();
    for (const a of assignments) {
      const list = classCodesByProf.get(a.professorId) ?? [];
      list.push(a.code);
      classCodesByProf.set(a.professorId, list);
    }

    const allRows: ProfessorRow[] = [];
    for (const p of profList) {
      const py = pyMap.get(p.id);
      const isActive = py?.isActive ?? true;
      const isCoordinator = py?.isCoordinator ?? false;
      const freeSlots = (py?.freeSlots as SchoolSlot[]) ?? [];

      if (query?.active !== undefined && isActive !== query.active) {
        continue;
      }

      allRows.push({
        id: p.id,
        fullName: p.fullName,
        subjectCode: p.subjectCode,
        phone: p.phone,
        email: p.email,
        isActive,
        isCoordinator,
        freeSlots,
        classCodes: classCodesByProf.get(p.id) ?? [],
      });
    }

    const sortBy = query?.sortBy || 'fullName';
    const sortOrder = query?.sortOrder || 'asc';
    allRows.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'subjectCode') {
        cmp = (a.subjectCode || '').localeCompare(b.subjectCode || '');
      } else if (sortBy === 'active' || sortBy === 'isActive') {
        cmp = Number(a.isActive) - Number(b.isActive);
      } else {
        cmp = a.fullName.localeCompare(b.fullName);
      }
      return sortOrder === 'desc' ? -cmp : cmp;
    });

    const page = Math.max(1, Number(query?.page || 1));
    const limit = Math.max(1, Math.min(100, Number(query?.limit || 50)));
    const offset = (page - 1) * limit;

    return {
      items: allRows.slice(offset, offset + limit),
      total: allRows.length,
    };
  }

  async get(scope: OwnerScope, id: number): Promise<ProfessorRow> {
    const [prof] = await this.db
      .select()
      .from(professors)
      .where(and(eq(professors.id, id), eq(professors.adviserId, scope.adviserId)));

    if (!prof) {
      throw new AppError(ErrorCode.NOT_FOUND, { field: 'id' });
    }

    const [py] = await this.db
      .select()
      .from(professorYears)
      .where(
        and(
          eq(professorYears.professorId, prof.id),
          eq(professorYears.schoolYearId, scope.yearId),
        ),
      );

    const assignments = await this.db
      .select({ code: classes.code })
      .from(professorAssignments)
      .innerJoin(classes, eq(classes.id, professorAssignments.classId))
      .where(
        and(
          eq(professorAssignments.professorId, prof.id),
          eq(professorAssignments.schoolYearId, scope.yearId),
          isNull(classes.archivedAt),
        ),
      );

    return {
      id: prof.id,
      fullName: prof.fullName,
      subjectCode: prof.subjectCode,
      phone: prof.phone,
      email: prof.email,
      isActive: py?.isActive ?? true,
      isCoordinator: py?.isCoordinator ?? false,
      freeSlots: (py?.freeSlots as SchoolSlot[]) ?? [],
      classCodes: assignments.map((a) => a.code),
    };
  }

  async update(scope: OwnerScope, id: number, input: PatchProfessorInput): Promise<ProfessorRow> {
    const [prof] = await this.db
      .select()
      .from(professors)
      .where(and(eq(professors.id, id), eq(professors.adviserId, scope.adviserId)));

    if (!prof) {
      throw new AppError(ErrorCode.NOT_FOUND, { field: 'id' });
    }

    // Update professor base table if relevant
    const profUpdates: Record<string, unknown> = {};
    if (input.fullName !== undefined) {
      profUpdates.fullName = input.fullName.trim();
      profUpdates.normalizedName = normalizeName(input.fullName.trim());
    }
    if (input.phone !== undefined) {
      profUpdates.phone = input.phone?.trim() || null;
    }
    if (input.email !== undefined) {
      profUpdates.email = input.email?.trim() || null;
    }
    if (Object.keys(profUpdates).length > 0) {
      profUpdates.updatedAt = new Date();
      await this.db.update(professors).set(profUpdates).where(eq(professors.id, id));
    }

    // Update or insert professorYears
    const yearUpdates: Record<string, unknown> = {};
    if (input.isActive !== undefined) {
      yearUpdates.isActive = input.isActive;
    }
    if (input.isCoordinator !== undefined) {
      yearUpdates.isCoordinator = input.isCoordinator;
    }
    if (input.freeSlots !== undefined) {
      yearUpdates.freeSlots = input.freeSlots;
    }

    if (Object.keys(yearUpdates).length > 0) {
      yearUpdates.updatedAt = new Date();
      await this.db
        .insert(professorYears)
        .values({
          professorId: id,
          schoolYearId: scope.yearId,
          isActive: input.isActive ?? true,
          isCoordinator: input.isCoordinator ?? false,
          freeSlots: input.freeSlots ?? [],
        })
        .onConflictDoUpdate({
          target: [professorYears.professorId, professorYears.schoolYearId],
          set: yearUpdates,
        });
    }

    return this.get(scope, id);
  }

  async assignClasses(scope: OwnerScope, professorId: number, classIds: number[]): Promise<void> {
    const [prof] = await this.db
      .select()
      .from(professors)
      .where(and(eq(professors.id, professorId), eq(professors.adviserId, scope.adviserId)));

    if (!prof) {
      throw new AppError(ErrorCode.NOT_FOUND, { field: 'id' });
    }

    // Verify all classIds exist and are owned by adviser in this year
    for (const cid of classIds) {
      const [cls] = await this.db
        .select()
        .from(classes)
        .where(
          and(
            eq(classes.id, cid),
            eq(classes.adviserId, scope.adviserId),
            eq(classes.schoolYearId, scope.yearId),
            isNull(classes.archivedAt),
          ),
        );
      if (!cls) {
        throw new AppError(ErrorCode.NOT_FOUND, { field: 'classIds', details: { classId: cid } });
      }

      // Check conflict: is this class already assigned to another professor for the same subject this year?
      const [conflict] = await this.db
        .select({ id: professorAssignments.id })
        .from(professorAssignments)
        .where(
          and(
            eq(professorAssignments.classId, cid),
            eq(professorAssignments.subjectCode, prof.subjectCode),
            eq(professorAssignments.schoolYearId, scope.yearId),
            ne(professorAssignments.professorId, prof.id),
          ),
        );

      if (conflict) {
        throw new AppError(ErrorCode.CONFLICT, {
          field: 'classIds',
          details: { classId: cid },
        });
      }
    }

    // Replace assignments in a transaction
    await this.db.transaction(async (tx) => {
      await tx
        .delete(professorAssignments)
        .where(
          and(
            eq(professorAssignments.professorId, prof.id),
            eq(professorAssignments.schoolYearId, scope.yearId),
          ),
        );

      for (const cid of classIds) {
        await tx.insert(professorAssignments).values({
          professorId: prof.id,
          classId: cid,
          subjectCode: prof.subjectCode,
          schoolYearId: scope.yearId,
        });
      }
    });
  }

  async assignmentsFor(
    scope: OwnerScope,
    yearId: number,
  ): Promise<{ professorId: number; classId: number; subjectCode: string }[]> {
    return this.db
      .select({
        professorId: professorAssignments.professorId,
        classId: professorAssignments.classId,
        subjectCode: professorAssignments.subjectCode,
      })
      .from(professorAssignments)
      .innerJoin(professors, eq(professors.id, professorAssignments.professorId))
      .where(
        and(
          eq(professors.adviserId, scope.adviserId),
          eq(professorAssignments.schoolYearId, yearId),
        ),
      );
  }
}
