import { Inject, Injectable } from '@nestjs/common';
import { normalizeName, type ProfessorRow, type SchoolSlot } from '@oriachad/shared';
import { and, eq, ilike, inArray, isNull, ne, or } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  classes,
  professorAssignments,
  professors,
  professorYears,
} from '../db/schema/index';

export type ProfessorDbRow = typeof professors.$inferSelect;

@Injectable()
export class ProfessorsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async findByIdentity(
    executor: Executor,
    adviserId: number,
    normalizedName: string,
    subjectCode: string,
  ): Promise<{ id: number } | null> {
    const [row] = await executor
      .select({ id: professors.id })
      .from(professors)
      .where(
        and(
          eq(professors.adviserId, adviserId),
          eq(professors.normalizedName, normalizedName),
          eq(professors.subjectCode, subjectCode),
        ),
      );
    return row ?? null;
  }

  async findOwnedById(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<ProfessorDbRow | null> {
    const [prof] = await executor
      .select()
      .from(professors)
      .where(and(eq(professors.id, id), eq(professors.adviserId, scope.adviserId)));
    return prof ?? null;
  }

  async insertProfessor(
    executor: Executor,
    values: typeof professors.$inferInsert,
  ): Promise<ProfessorDbRow> {
    const [row] = await executor.insert(professors).values(values).returning();
    return row!;
  }

  async updateProfessor(
    executor: Executor,
    id: number,
    values: Partial<typeof professors.$inferInsert>,
  ): Promise<void> {
    await executor.update(professors).set(values).where(eq(professors.id, id));
  }

  async upsertProfessorYear(
    executor: Executor,
    professorId: number,
    schoolYearId: number,
    values: { isActive: boolean; isCoordinator: boolean; freeSlots: SchoolSlot[] },
    updateSet: Partial<typeof professorYears.$inferInsert>,
  ): Promise<void> {
    await executor
      .insert(professorYears)
      .values({
        professorId,
        schoolYearId,
        ...values,
      })
      .onConflictDoUpdate({
        target: [professorYears.professorId, professorYears.schoolYearId],
        set: updateSet,
      });
  }

  async listRows(
    executor: Executor = this.db,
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
    if (query?.subject) conditions.push(eq(professors.subjectCode, query.subject));
    if (query?.q) {
      const q = query.q.trim();
      conditions.push(
        or(ilike(professors.fullName, `%${q}%`), ilike(professors.normalizedName, `%${normalizeName(q)}%`))!,
      );
    }

    const profList = await executor.select().from(professors).where(and(...conditions));
    if (profList.length === 0) return { items: [], total: 0 };

    const profIds = profList.map((p) => p.id);
    const [pyList, assignments] = await Promise.all([
      executor
        .select()
        .from(professorYears)
        .where(and(inArray(professorYears.professorId, profIds), eq(professorYears.schoolYearId, scope.yearId))),
      executor
        .select({ professorId: professorAssignments.professorId, code: classes.code })
        .from(professorAssignments)
        .innerJoin(classes, eq(classes.id, professorAssignments.classId))
        .where(
          and(
            inArray(professorAssignments.professorId, profIds),
            eq(professorAssignments.schoolYearId, scope.yearId),
            isNull(classes.archivedAt),
          ),
        ),
    ]);

    const pyMap = new Map(pyList.map((py) => [py.professorId, py]));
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
      if (query?.active !== undefined && isActive !== query.active) continue;

      allRows.push({
        id: p.id,
        fullName: p.fullName,
        subjectCode: p.subjectCode,
        phone: p.phone,
        email: p.email,
        isActive,
        isCoordinator: py?.isCoordinator ?? false,
        freeSlots: (py?.freeSlots as SchoolSlot[]) ?? [],
        classCodes: classCodesByProf.get(p.id) ?? [],
      });
    }

    const sortBy = query?.sortBy || 'fullName';
    const sortOrder = query?.sortOrder || 'asc';
    allRows.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'subjectCode') cmp = (a.subjectCode || '').localeCompare(b.subjectCode || '');
      else if (sortBy === 'active' || sortBy === 'isActive') cmp = Number(a.isActive) - Number(b.isActive);
      else cmp = a.fullName.localeCompare(b.fullName);
      return sortOrder === 'desc' ? -cmp : cmp;
    });

    const page = Math.max(1, Number(query?.page || 1));
    const limit = Math.max(1, Math.min(100, Number(query?.limit || 50)));
    const offset = (page - 1) * limit;

    return { items: allRows.slice(offset, offset + limit), total: allRows.length };
  }

  async getRow(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<ProfessorRow | null> {
    const prof = await this.findOwnedById(executor, scope, id);
    if (!prof) return null;

    const [[py], assignments] = await Promise.all([
      executor
        .select()
        .from(professorYears)
        .where(and(eq(professorYears.professorId, prof.id), eq(professorYears.schoolYearId, scope.yearId))),
      executor
        .select({ code: classes.code })
        .from(professorAssignments)
        .innerJoin(classes, eq(classes.id, professorAssignments.classId))
        .where(
          and(
            eq(professorAssignments.professorId, prof.id),
            eq(professorAssignments.schoolYearId, scope.yearId),
            isNull(classes.archivedAt),
          ),
        ),
    ]);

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

  async findOwnedClassIdsInYear(
    executor: Executor,
    scope: OwnerScope,
    classIds: number[],
  ): Promise<Set<number>> {
    if (classIds.length === 0) return new Set();
    const rows = await executor
      .select({ id: classes.id })
      .from(classes)
      .where(
        and(
          inArray(classes.id, classIds),
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
          isNull(classes.archivedAt),
        ),
      );
    return new Set(rows.map((r) => r.id));
  }

  async findConflictingClassIds(
    executor: Executor,
    professorId: number,
    subjectCode: string,
    schoolYearId: number,
    classIds: number[],
  ): Promise<number[]> {
    if (classIds.length === 0) return [];
    const rows = await executor
      .select({ classId: professorAssignments.classId })
      .from(professorAssignments)
      .where(
        and(
          inArray(professorAssignments.classId, classIds),
          eq(professorAssignments.subjectCode, subjectCode),
          eq(professorAssignments.schoolYearId, schoolYearId),
          ne(professorAssignments.professorId, professorId),
        ),
      );
    return rows.map((r) => r.classId);
  }

  async replaceAssignments(
    executor: Executor,
    professorId: number,
    subjectCode: string,
    schoolYearId: number,
    classIds: number[],
  ): Promise<void> {
    await executor
      .delete(professorAssignments)
      .where(
        and(
          eq(professorAssignments.professorId, professorId),
          eq(professorAssignments.schoolYearId, schoolYearId),
        ),
      );
    if (classIds.length > 0) {
      await executor.insert(professorAssignments).values(
        classIds.map((classId) => ({
          professorId,
          classId,
          subjectCode,
          schoolYearId,
        })),
      );
    }
  }

  assignmentsFor(
    executor: Executor = this.db,
    scope: OwnerScope,
    yearId: number,
  ): Promise<{ professorId: number; classId: number; subjectCode: string }[]> {
    return executor
      .select({
        professorId: professorAssignments.professorId,
        classId: professorAssignments.classId,
        subjectCode: professorAssignments.subjectCode,
      })
      .from(professorAssignments)
      .innerJoin(professors, eq(professors.id, professorAssignments.professorId))
      .where(and(eq(professors.adviserId, scope.adviserId), eq(professorAssignments.schoolYearId, yearId)));
  }
}
