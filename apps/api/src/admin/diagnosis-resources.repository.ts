import { Inject, Injectable } from '@nestjs/common';
import {
  type AuthPrincipal,
  type DiagnosisCategoryDto,
  type DirectionShedDto,
  type RequiredProcedureDto,
  type SupportCounselorDto,
  type SupportStudentDto,
  UserRole,
} from '@oriachad/shared';
import { and, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  diagnoses,
  diagnosisCategories,
  diagnosisDirectionSheds,
  diagnosisRequiredProcedures,
  diagnosisSupportCounselors,
  diagnosisSupportStudents,
  directionSheds,
  requiredProcedures,
  supportCounselors,
  supportStudents,
} from '../db/schema/index';

export interface DiagnosisResourcesBundle {
  supportStudents: SupportStudentDto[];
  supportCounselors: SupportCounselorDto[];
  requiredProcedures: RequiredProcedureDto[];
  directionSheds: DirectionShedDto[];
}

@Injectable()
export class DiagnosisResourcesRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  // ── Diagnosis Categories ──────────────────────────────────────────

  async listDiagnosisCategories(
    executor: Executor = this.db,
    q?: string,
  ): Promise<DiagnosisCategoryDto[]> {
    const conditions = [isNull(diagnosisCategories.archivedAt)];
    if (q?.trim()) {
      const qTerm = `%${q.trim()}%`;
      conditions.push(ilike(diagnosisCategories.nameAr, qTerm));
    }
    const rows = await executor
      .select()
      .from(diagnosisCategories)
      .where(and(...conditions))
      .orderBy(diagnosisCategories.nameAr);
    return rows.map(toDiagnosisCategoryDto);
  }

  async findDiagnosisCategoryById(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select()
      .from(diagnosisCategories)
      .where(and(eq(diagnosisCategories.id, id), isNull(diagnosisCategories.archivedAt)));
    return row ?? null;
  }

  async insertDiagnosisCategory(
    executor: Executor = this.db,
    values: typeof diagnosisCategories.$inferInsert,
  ): Promise<DiagnosisCategoryDto> {
    const [created] = await executor.insert(diagnosisCategories).values(values).returning();
    return toDiagnosisCategoryDto(created!);
  }

  async updateDiagnosisCategory(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof diagnosisCategories.$inferInsert>,
  ): Promise<DiagnosisCategoryDto> {
    const [updated] = await executor
      .update(diagnosisCategories)
      .set(values)
      .where(eq(diagnosisCategories.id, id))
      .returning();
    if (values.nameAr) {
      await executor
        .update(diagnoses)
        .set({ categoryAr: values.nameAr })
        .where(eq(diagnoses.categoryId, id));
    }
    return toDiagnosisCategoryDto(updated!);
  }

  // ── Support Students ──────────────────────────────────────────────

  async listSupportStudents(
    executor: Executor = this.db,
    user?: AuthPrincipal,
    q?: string,
  ): Promise<SupportStudentDto[]> {
    const conditions = [isNull(supportStudents.archivedAt)];
    if (user?.role === UserRole.ADVISER) {
      const myId = user.adviserId ?? user.userId;
      conditions.push(or(eq(supportStudents.isPublished, true), eq(supportStudents.adviserId, myId))!);
    }
    if (q?.trim()) {
      const qTerm = `%${q.trim()}%`;
      conditions.push(
        or(
          ilike(supportStudents.nameAr, qTerm),
          ilike(supportStudents.fileName, qTerm),
          ilike(supportStudents.fileType, qTerm),
        )!,
      );
    }
    const rows = await executor
      .select()
      .from(supportStudents)
      .where(and(...conditions))
      .orderBy(supportStudents.nameAr);
    return rows.map(toSupportStudentDto);
  }

  async findSupportStudentById(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select()
      .from(supportStudents)
      .where(and(eq(supportStudents.id, id), isNull(supportStudents.archivedAt)));
    return row ?? null;
  }

  async insertSupportStudent(
    executor: Executor = this.db,
    values: typeof supportStudents.$inferInsert,
  ): Promise<SupportStudentDto> {
    const [created] = await executor.insert(supportStudents).values(values).returning();
    return toSupportStudentDto(created!);
  }

  async updateSupportStudent(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof supportStudents.$inferInsert>,
  ): Promise<SupportStudentDto> {
    const [updated] = await executor
      .update(supportStudents)
      .set(values)
      .where(eq(supportStudents.id, id))
      .returning();
    return toSupportStudentDto(updated!);
  }

  // ── Support Counselors ────────────────────────────────────────────

  async listSupportCounselors(
    executor: Executor = this.db,
    user?: AuthPrincipal,
    q?: string,
  ): Promise<SupportCounselorDto[]> {
    const conditions = [isNull(supportCounselors.archivedAt)];
    if (user?.role === UserRole.ADVISER) {
      const myId = user.adviserId ?? user.userId;
      conditions.push(
        or(eq(supportCounselors.isPublished, true), eq(supportCounselors.adviserId, myId))!,
      );
    }
    if (q?.trim()) {
      const qTerm = `%${q.trim()}%`;
      conditions.push(
        or(
          ilike(supportCounselors.nameAr, qTerm),
          ilike(supportCounselors.fileName, qTerm),
          ilike(supportCounselors.fileType, qTerm),
        )!,
      );
    }
    const rows = await executor
      .select()
      .from(supportCounselors)
      .where(and(...conditions))
      .orderBy(supportCounselors.nameAr);
    return rows.map(toSupportCounselorDto);
  }

  async findSupportCounselorById(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select()
      .from(supportCounselors)
      .where(and(eq(supportCounselors.id, id), isNull(supportCounselors.archivedAt)));
    return row ?? null;
  }

  async insertSupportCounselor(
    executor: Executor = this.db,
    values: typeof supportCounselors.$inferInsert,
  ): Promise<SupportCounselorDto> {
    const [created] = await executor.insert(supportCounselors).values(values).returning();
    return toSupportCounselorDto(created!);
  }

  async updateSupportCounselor(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof supportCounselors.$inferInsert>,
  ): Promise<SupportCounselorDto> {
    const [updated] = await executor
      .update(supportCounselors)
      .set(values)
      .where(eq(supportCounselors.id, id))
      .returning();
    return toSupportCounselorDto(updated!);
  }

  // ── Required Procedures ───────────────────────────────────────────

  async listRequiredProcedures(
    executor: Executor = this.db,
    q?: string,
  ): Promise<RequiredProcedureDto[]> {
    const conditions = [isNull(requiredProcedures.archivedAt)];
    if (q?.trim()) conditions.push(ilike(requiredProcedures.nameAr, `%${q.trim()}%`));
    const rows = await executor
      .select()
      .from(requiredProcedures)
      .where(and(...conditions))
      .orderBy(requiredProcedures.nameAr);
    return rows.map(toRequiredProcedureDto);
  }

  async findRequiredProcedureById(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select()
      .from(requiredProcedures)
      .where(and(eq(requiredProcedures.id, id), isNull(requiredProcedures.archivedAt)));
    return row ?? null;
  }

  async insertRequiredProcedure(
    executor: Executor = this.db,
    values: typeof requiredProcedures.$inferInsert,
  ): Promise<RequiredProcedureDto> {
    const [created] = await executor.insert(requiredProcedures).values(values).returning();
    return toRequiredProcedureDto(created!);
  }

  async updateRequiredProcedure(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof requiredProcedures.$inferInsert>,
  ): Promise<RequiredProcedureDto> {
    const [updated] = await executor
      .update(requiredProcedures)
      .set(values)
      .where(eq(requiredProcedures.id, id))
      .returning();
    return toRequiredProcedureDto(updated!);
  }

  // ── Direction Sheds ───────────────────────────────────────────────

  async listDirectionSheds(executor: Executor = this.db, q?: string): Promise<DirectionShedDto[]> {
    const conditions = [isNull(directionSheds.archivedAt)];
    if (q?.trim()) conditions.push(ilike(directionSheds.nameAr, `%${q.trim()}%`));
    const rows = await executor
      .select()
      .from(directionSheds)
      .where(and(...conditions))
      .orderBy(directionSheds.nameAr);
    return rows.map(toDirectionShedDto);
  }

  async findDirectionShedById(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select()
      .from(directionSheds)
      .where(and(eq(directionSheds.id, id), isNull(directionSheds.archivedAt)));
    return row ?? null;
  }

  async insertDirectionShed(
    executor: Executor = this.db,
    values: typeof directionSheds.$inferInsert,
  ): Promise<DirectionShedDto> {
    const [created] = await executor.insert(directionSheds).values(values).returning();
    return toDirectionShedDto(created!);
  }

  async updateDirectionShed(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof directionSheds.$inferInsert>,
  ): Promise<DirectionShedDto> {
    const [updated] = await executor
      .update(directionSheds)
      .set(values)
      .where(eq(directionSheds.id, id))
      .returning();
    return toDirectionShedDto(updated!);
  }

  // ── Diagnosis links ───────────────────────────────────────────────

  async diagnosisExists(executor: Executor = this.db, diagnosisId: number): Promise<boolean> {
    const [row] = await executor
      .select({ id: diagnoses.id })
      .from(diagnoses)
      .where(and(eq(diagnoses.id, diagnosisId), isNull(diagnoses.archivedAt)));
    return Boolean(row);
  }

  async replaceDiagnosisSupportStudents(executor: Executor, diagnosisId: number, ids: number[]) {
    await executor
      .delete(diagnosisSupportStudents)
      .where(eq(diagnosisSupportStudents.diagnosisId, diagnosisId));
    if (ids.length > 0) {
      await executor
        .insert(diagnosisSupportStudents)
        .values(ids.map((supportStudentId) => ({ diagnosisId, supportStudentId })));
    }
  }

  async replaceDiagnosisSupportCounselors(executor: Executor, diagnosisId: number, ids: number[]) {
    await executor
      .delete(diagnosisSupportCounselors)
      .where(eq(diagnosisSupportCounselors.diagnosisId, diagnosisId));
    if (ids.length > 0) {
      await executor
        .insert(diagnosisSupportCounselors)
        .values(ids.map((supportCounselorId) => ({ diagnosisId, supportCounselorId })));
    }
  }

  async replaceDiagnosisRequiredProcedures(executor: Executor, diagnosisId: number, ids: number[]) {
    await executor
      .delete(diagnosisRequiredProcedures)
      .where(eq(diagnosisRequiredProcedures.diagnosisId, diagnosisId));
    if (ids.length > 0) {
      await executor
        .insert(diagnosisRequiredProcedures)
        .values(ids.map((requiredProcedureId) => ({ diagnosisId, requiredProcedureId })));
    }
  }

  async replaceDiagnosisDirectionSheds(executor: Executor, diagnosisId: number, ids: number[]) {
    await executor
      .delete(diagnosisDirectionSheds)
      .where(eq(diagnosisDirectionSheds.diagnosisId, diagnosisId));
    if (ids.length > 0) {
      await executor
        .insert(diagnosisDirectionSheds)
        .values(ids.map((directionShedId) => ({ diagnosisId, directionShedId })));
    }
  }

  async getResourcesForDiagnoses(
    executor: Executor = this.db,
    diagnosisIds: number[],
  ): Promise<Map<number, DiagnosisResourcesBundle>> {
    const result = new Map<number, DiagnosisResourcesBundle>();
    if (diagnosisIds.length === 0) return result;

    for (const id of diagnosisIds) {
      result.set(id, {
        supportStudents: [],
        supportCounselors: [],
        requiredProcedures: [],
        directionSheds: [],
      });
    }

    const [stuRows, couRows, procRows, dirRows] = await Promise.all([
      executor
        .select({
          diagnosisId: diagnosisSupportStudents.diagnosisId,
          item: supportStudents,
        })
        .from(diagnosisSupportStudents)
        .innerJoin(supportStudents, eq(diagnosisSupportStudents.supportStudentId, supportStudents.id))
        .where(
          and(
            inArray(diagnosisSupportStudents.diagnosisId, diagnosisIds),
            isNull(supportStudents.archivedAt),
          ),
        ),
      executor
        .select({
          diagnosisId: diagnosisSupportCounselors.diagnosisId,
          item: supportCounselors,
        })
        .from(diagnosisSupportCounselors)
        .innerJoin(
          supportCounselors,
          eq(diagnosisSupportCounselors.supportCounselorId, supportCounselors.id),
        )
        .where(
          and(
            inArray(diagnosisSupportCounselors.diagnosisId, diagnosisIds),
            isNull(supportCounselors.archivedAt),
          ),
        ),
      executor
        .select({
          diagnosisId: diagnosisRequiredProcedures.diagnosisId,
          item: requiredProcedures,
        })
        .from(diagnosisRequiredProcedures)
        .innerJoin(
          requiredProcedures,
          eq(diagnosisRequiredProcedures.requiredProcedureId, requiredProcedures.id),
        )
        .where(
          and(
            inArray(diagnosisRequiredProcedures.diagnosisId, diagnosisIds),
            isNull(requiredProcedures.archivedAt),
          ),
        ),
      executor
        .select({
          diagnosisId: diagnosisDirectionSheds.diagnosisId,
          item: directionSheds,
        })
        .from(diagnosisDirectionSheds)
        .innerJoin(directionSheds, eq(diagnosisDirectionSheds.directionShedId, directionSheds.id))
        .where(
          and(
            inArray(diagnosisDirectionSheds.diagnosisId, diagnosisIds),
            isNull(directionSheds.archivedAt),
          ),
        ),
    ]);

    for (const r of stuRows) result.get(r.diagnosisId)?.supportStudents.push(toSupportStudentDto(r.item));
    for (const r of couRows) result.get(r.diagnosisId)?.supportCounselors.push(toSupportCounselorDto(r.item));
    for (const r of procRows) result.get(r.diagnosisId)?.requiredProcedures.push(toRequiredProcedureDto(r.item));
    for (const r of dirRows) result.get(r.diagnosisId)?.directionSheds.push(toDirectionShedDto(r.item));

    return result;
  }
}

function toSupportStudentDto(r: typeof supportStudents.$inferSelect): SupportStudentDto {
  return {
    id: r.id,
    nameAr: r.nameAr,
    url: r.url,
    fileName: r.fileName,
    fileType: r.fileType,
    description: r.description ?? null,
    sec1Title: r.sec1Title ?? null,
    sec1Desc: r.sec1Desc ?? null,
    sec2Title: r.sec2Title ?? null,
    sec2Desc: r.sec2Desc ?? null,
    notice: r.notice ?? null,
    adviserId: r.adviserId ?? null,
    isPublished: r.isPublished ?? true,
  };
}

function toSupportCounselorDto(r: typeof supportCounselors.$inferSelect): SupportCounselorDto {
  return {
    id: r.id,
    nameAr: r.nameAr,
    url: r.url,
    fileName: r.fileName,
    fileType: r.fileType,
    description: r.description ?? null,
    sec1Title: r.sec1Title ?? null,
    sec1Desc: r.sec1Desc ?? null,
    sec2Title: r.sec2Title ?? null,
    sec2Desc: r.sec2Desc ?? null,
    notice: r.notice ?? null,
    adviserId: r.adviserId ?? null,
    isPublished: r.isPublished ?? true,
  };
}

function toRequiredProcedureDto(r: typeof requiredProcedures.$inferSelect): RequiredProcedureDto {
  return {
    id: r.id,
    nameAr: r.nameAr,
    badge: r.badge ?? null,
    description: r.description ?? null,
    party: r.party ?? null,
    timing: r.timing ?? null,
    registry: r.registry ?? null,
    steps: (r.steps as string[]) ?? [],
    notice: r.notice ?? null,
  };
}

function toDirectionShedDto(r: typeof directionSheds.$inferSelect): DirectionShedDto {
  return {
    id: r.id,
    nameAr: r.nameAr,
    badge: r.badge ?? null,
    badgeSub: r.badgeSub ?? null,
    description: r.description ?? null,
    goal: r.goal ?? null,
    method: r.method ?? null,
    tool: r.tool ?? null,
    axesTitle: r.axesTitle ?? null,
    axes: (r.axes as string[]) ?? [],
    tip: r.tip ?? null,
  };
}

function toDiagnosisCategoryDto(r: typeof diagnosisCategories.$inferSelect): DiagnosisCategoryDto {
  return {
    id: r.id,
    nameAr: r.nameAr,
    description: r.description ?? null,
  };
}
