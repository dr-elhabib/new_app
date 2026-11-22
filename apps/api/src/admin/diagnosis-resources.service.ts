import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  type AuthPrincipal,
  type CreateDirectionShedInput,
  type CreateRequiredProcedureInput,
  type CreateSupportCounselorInput,
  type CreateSupportStudentInput,
  type DirectionShedDto,
  ErrorCode,
  type RequiredProcedureDto,
  type SupportCounselorDto,
  type SupportStudentDto,
  type UpdateDirectionShedInput,
  type UpdateRequiredProcedureInput,
  type UpdateSupportCounselorInput,
  type UpdateSupportStudentInput,
  UserRole,
} from '@oriachad/shared';
import { and, eq, ilike, isNull, or } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  diagnoses,
  diagnosisDirectionSheds,
  diagnosisRequiredProcedures,
  diagnosisSupportCounselors,
  diagnosisSupportStudents,
  directionSheds,
  requiredProcedures,
  supportCounselors,
  supportStudents,
} from '../db/schema/index';

@Injectable()
export class DiagnosisResourcesService {
  constructor(@Inject(DB) private readonly db: Database) {}

  // ── Support Students ──────────────────────────────────────────────

  async listSupportStudents(user?: AuthPrincipal, q?: string): Promise<SupportStudentDto[]> {
    const conditions = [isNull(supportStudents.archivedAt)];

    // Role-based filtering:
    // If user is ADVISER: only see approved/published supports OR their own created private supports
    if (user?.role === UserRole.ADVISER) {
      const myId = user.adviserId ?? user.userId;
      conditions.push(
        or(
          eq(supportStudents.isPublished, true),
          eq(supportStudents.adviserId, myId),
        )!,
      );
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
    const rows = await this.db
      .select()
      .from(supportStudents)
      .where(and(...conditions))
      .orderBy(supportStudents.nameAr);
    return rows.map((r) => this.toSupportStudentDto(r));
  }

  async createSupportStudent(user: AuthPrincipal, input: CreateSupportStudentInput): Promise<SupportStudentDto> {
    const isAdviser = user.role === UserRole.ADVISER;
    const adviserId = isAdviser ? (user.adviserId ?? user.userId) : null;
    const isPublished = !isAdviser; // Private for adviser pending admin publication; published immediately if admin

    const [created] = await this.db
      .insert(supportStudents)
      .values({
        nameAr: input.nameAr,
        url: input.url ?? null,
        fileName: input.fileName ?? null,
        fileType: input.fileType ?? null,
        adviserId,
        isPublished,
      })
      .returning();
    return this.toSupportStudentDto(created!);
  }

  async publishSupportStudent(id: number): Promise<SupportStudentDto> {
    const [existing] = await this.db
      .select()
      .from(supportStudents)
      .where(and(eq(supportStudents.id, id), isNull(supportStudents.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(supportStudents)
      .set({
        isPublished: true,
        updatedAt: new Date(),
      })
      .where(eq(supportStudents.id, id))
      .returning();
    return this.toSupportStudentDto(updated!);
  }

  async unpublishSupportStudent(id: number): Promise<SupportStudentDto> {
    const [existing] = await this.db
      .select()
      .from(supportStudents)
      .where(and(eq(supportStudents.id, id), isNull(supportStudents.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(supportStudents)
      .set({
        isPublished: false,
        updatedAt: new Date(),
      })
      .where(eq(supportStudents.id, id))
      .returning();
    return this.toSupportStudentDto(updated!);
  }

  async updateSupportStudent(id: number, input: UpdateSupportStudentInput): Promise<SupportStudentDto> {
    const [existing] = await this.db
      .select()
      .from(supportStudents)
      .where(and(eq(supportStudents.id, id), isNull(supportStudents.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(supportStudents)
      .set({
        nameAr: input.nameAr ?? existing.nameAr,
        url: input.url !== undefined ? input.url : existing.url,
        fileName: input.fileName !== undefined ? input.fileName : existing.fileName,
        fileType: input.fileType !== undefined ? input.fileType : existing.fileType,
        updatedAt: new Date(),
      })
      .where(eq(supportStudents.id, id))
      .returning();
    return this.toSupportStudentDto(updated!);
  }

  async archiveSupportStudent(id: number): Promise<void> {
    const [existing] = await this.db
      .select({ id: supportStudents.id })
      .from(supportStudents)
      .where(and(eq(supportStudents.id, id), isNull(supportStudents.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(supportStudents)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(supportStudents.id, id));
  }

  // ── Support Counselors ────────────────────────────────────────────

  async listSupportCounselors(user?: AuthPrincipal, q?: string): Promise<SupportCounselorDto[]> {
    const conditions = [isNull(supportCounselors.archivedAt)];

    if (user?.role === UserRole.ADVISER) {
      const myId = user.adviserId ?? user.userId;
      conditions.push(
        or(
          eq(supportCounselors.isPublished, true),
          eq(supportCounselors.adviserId, myId),
        )!,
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
    const rows = await this.db
      .select()
      .from(supportCounselors)
      .where(and(...conditions))
      .orderBy(supportCounselors.nameAr);
    return rows.map((r) => this.toSupportCounselorDto(r));
  }

  async createSupportCounselor(user: AuthPrincipal, input: CreateSupportCounselorInput): Promise<SupportCounselorDto> {
    const isAdviser = user.role === UserRole.ADVISER;
    const adviserId = isAdviser ? (user.adviserId ?? user.userId) : null;
    const isPublished = !isAdviser;

    const [created] = await this.db
      .insert(supportCounselors)
      .values({
        nameAr: input.nameAr,
        url: input.url ?? null,
        fileName: input.fileName ?? null,
        fileType: input.fileType ?? null,
        adviserId,
        isPublished,
      })
      .returning();
    return this.toSupportCounselorDto(created!);
  }

  async publishSupportCounselor(id: number): Promise<SupportCounselorDto> {
    const [existing] = await this.db
      .select()
      .from(supportCounselors)
      .where(and(eq(supportCounselors.id, id), isNull(supportCounselors.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(supportCounselors)
      .set({
        isPublished: true,
        updatedAt: new Date(),
      })
      .where(eq(supportCounselors.id, id))
      .returning();
    return this.toSupportCounselorDto(updated!);
  }

  async unpublishSupportCounselor(id: number): Promise<SupportCounselorDto> {
    const [existing] = await this.db
      .select()
      .from(supportCounselors)
      .where(and(eq(supportCounselors.id, id), isNull(supportCounselors.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(supportCounselors)
      .set({
        isPublished: false,
        updatedAt: new Date(),
      })
      .where(eq(supportCounselors.id, id))
      .returning();
    return this.toSupportCounselorDto(updated!);
  }

  async updateSupportCounselor(id: number, input: UpdateSupportCounselorInput): Promise<SupportCounselorDto> {
    const [existing] = await this.db
      .select()
      .from(supportCounselors)
      .where(and(eq(supportCounselors.id, id), isNull(supportCounselors.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(supportCounselors)
      .set({
        nameAr: input.nameAr ?? existing.nameAr,
        url: input.url !== undefined ? input.url : existing.url,
        fileName: input.fileName !== undefined ? input.fileName : existing.fileName,
        fileType: input.fileType !== undefined ? input.fileType : existing.fileType,
        updatedAt: new Date(),
      })
      .where(eq(supportCounselors.id, id))
      .returning();
    return this.toSupportCounselorDto(updated!);
  }

  async archiveSupportCounselor(id: number): Promise<void> {
    const [existing] = await this.db
      .select({ id: supportCounselors.id })
      .from(supportCounselors)
      .where(and(eq(supportCounselors.id, id), isNull(supportCounselors.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(supportCounselors)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(supportCounselors.id, id));
  }

  // ── Required Procedures ───────────────────────────────────────────

  async listRequiredProcedures(q?: string): Promise<RequiredProcedureDto[]> {
    const conditions = [isNull(requiredProcedures.archivedAt)];
    if (q?.trim()) {
      conditions.push(ilike(requiredProcedures.nameAr, `%${q.trim()}%`));
    }
    const rows = await this.db
      .select()
      .from(requiredProcedures)
      .where(and(...conditions))
      .orderBy(requiredProcedures.nameAr);
    return rows.map((r) => ({ id: r.id, nameAr: r.nameAr }));
  }

  async createRequiredProcedure(input: CreateRequiredProcedureInput): Promise<RequiredProcedureDto> {
    const [created] = await this.db
      .insert(requiredProcedures)
      .values({ nameAr: input.nameAr })
      .returning();
    return { id: created!.id, nameAr: created!.nameAr };
  }

  async updateRequiredProcedure(id: number, input: UpdateRequiredProcedureInput): Promise<RequiredProcedureDto> {
    const [existing] = await this.db
      .select()
      .from(requiredProcedures)
      .where(and(eq(requiredProcedures.id, id), isNull(requiredProcedures.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(requiredProcedures)
      .set({ nameAr: input.nameAr ?? existing.nameAr, updatedAt: new Date() })
      .where(eq(requiredProcedures.id, id))
      .returning();
    return { id: updated!.id, nameAr: updated!.nameAr };
  }

  async archiveRequiredProcedure(id: number): Promise<void> {
    const [existing] = await this.db
      .select({ id: requiredProcedures.id })
      .from(requiredProcedures)
      .where(and(eq(requiredProcedures.id, id), isNull(requiredProcedures.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(requiredProcedures)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(requiredProcedures.id, id));
  }

  // ── Direction Sheds ───────────────────────────────────────────────

  async listDirectionSheds(q?: string): Promise<DirectionShedDto[]> {
    const conditions = [isNull(directionSheds.archivedAt)];
    if (q?.trim()) {
      conditions.push(ilike(directionSheds.nameAr, `%${q.trim()}%`));
    }
    const rows = await this.db
      .select()
      .from(directionSheds)
      .where(and(...conditions))
      .orderBy(directionSheds.nameAr);
    return rows.map((r) => ({ id: r.id, nameAr: r.nameAr }));
  }

  async createDirectionShed(input: CreateDirectionShedInput): Promise<DirectionShedDto> {
    const [created] = await this.db
      .insert(directionSheds)
      .values({ nameAr: input.nameAr })
      .returning();
    return { id: created!.id, nameAr: created!.nameAr };
  }

  async updateDirectionShed(id: number, input: UpdateDirectionShedInput): Promise<DirectionShedDto> {
    const [existing] = await this.db
      .select()
      .from(directionSheds)
      .where(and(eq(directionSheds.id, id), isNull(directionSheds.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(directionSheds)
      .set({ nameAr: input.nameAr ?? existing.nameAr, updatedAt: new Date() })
      .where(eq(directionSheds.id, id))
      .returning();
    return { id: updated!.id, nameAr: updated!.nameAr };
  }

  async archiveDirectionShed(id: number): Promise<void> {
    const [existing] = await this.db
      .select({ id: directionSheds.id })
      .from(directionSheds)
      .where(and(eq(directionSheds.id, id), isNull(directionSheds.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(directionSheds)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(directionSheds.id, id));
  }

  // ── Link resources to a diagnosis ─────────────────────────────────

  async setDiagnosisSupportStudents(diagnosisId: number, ids: number[]): Promise<void> {
    await this.assertDiagnosisExists(diagnosisId);
    await this.db.delete(diagnosisSupportStudents).where(eq(diagnosisSupportStudents.diagnosisId, diagnosisId));
    if (ids.length > 0) {
      await this.db.insert(diagnosisSupportStudents).values(
        ids.map((supportStudentId) => ({ diagnosisId, supportStudentId })),
      );
    }
  }

  async setDiagnosisSupportCounselors(diagnosisId: number, ids: number[]): Promise<void> {
    await this.assertDiagnosisExists(diagnosisId);
    await this.db.delete(diagnosisSupportCounselors).where(eq(diagnosisSupportCounselors.diagnosisId, diagnosisId));
    if (ids.length > 0) {
      await this.db.insert(diagnosisSupportCounselors).values(
        ids.map((supportCounselorId) => ({ diagnosisId, supportCounselorId })),
      );
    }
  }

  async setDiagnosisRequiredProcedures(diagnosisId: number, ids: number[]): Promise<void> {
    await this.assertDiagnosisExists(diagnosisId);
    await this.db.delete(diagnosisRequiredProcedures).where(eq(diagnosisRequiredProcedures.diagnosisId, diagnosisId));
    if (ids.length > 0) {
      await this.db.insert(diagnosisRequiredProcedures).values(
        ids.map((requiredProcedureId) => ({ diagnosisId, requiredProcedureId })),
      );
    }
  }

  async setDiagnosisDirectionSheds(diagnosisId: number, ids: number[]): Promise<void> {
    await this.assertDiagnosisExists(diagnosisId);
    await this.db.delete(diagnosisDirectionSheds).where(eq(diagnosisDirectionSheds.diagnosisId, diagnosisId));
    if (ids.length > 0) {
      await this.db.insert(diagnosisDirectionSheds).values(
        ids.map((directionShedId) => ({ diagnosisId, directionShedId })),
      );
    }
  }

  // ── Load resources for a diagnosis (used by DiagnosesService) ─────

  async getResourcesForDiagnosis(diagnosisId: number) {
    const [stuRows, couRows, procRows, dirRows] = await Promise.all([
      this.db
        .select({ id: supportStudents.id, nameAr: supportStudents.nameAr, url: supportStudents.url, fileName: supportStudents.fileName, fileType: supportStudents.fileType })
        .from(diagnosisSupportStudents)
        .innerJoin(supportStudents, eq(diagnosisSupportStudents.supportStudentId, supportStudents.id))
        .where(and(eq(diagnosisSupportStudents.diagnosisId, diagnosisId), isNull(supportStudents.archivedAt))),
      this.db
        .select({ id: supportCounselors.id, nameAr: supportCounselors.nameAr, url: supportCounselors.url, fileName: supportCounselors.fileName, fileType: supportCounselors.fileType })
        .from(diagnosisSupportCounselors)
        .innerJoin(supportCounselors, eq(diagnosisSupportCounselors.supportCounselorId, supportCounselors.id))
        .where(and(eq(diagnosisSupportCounselors.diagnosisId, diagnosisId), isNull(supportCounselors.archivedAt))),
      this.db
        .select({ id: requiredProcedures.id, nameAr: requiredProcedures.nameAr })
        .from(diagnosisRequiredProcedures)
        .innerJoin(requiredProcedures, eq(diagnosisRequiredProcedures.requiredProcedureId, requiredProcedures.id))
        .where(and(eq(diagnosisRequiredProcedures.diagnosisId, diagnosisId), isNull(requiredProcedures.archivedAt))),
      this.db
        .select({ id: directionSheds.id, nameAr: directionSheds.nameAr })
        .from(diagnosisDirectionSheds)
        .innerJoin(directionSheds, eq(diagnosisDirectionSheds.directionShedId, directionSheds.id))
        .where(and(eq(diagnosisDirectionSheds.diagnosisId, diagnosisId), isNull(directionSheds.archivedAt))),
    ]);

    return {
      supportStudents: stuRows as SupportStudentDto[],
      supportCounselors: couRows as SupportCounselorDto[],
      requiredProcedures: procRows as RequiredProcedureDto[],
      directionSheds: dirRows as DirectionShedDto[],
    };
  }

  async getResourcesForDiagnoses(diagnosisIds: number[]) {
    if (diagnosisIds.length === 0) return new Map<number, Awaited<ReturnType<typeof this.getResourcesForDiagnosis>>>();

    const result = new Map<number, Awaited<ReturnType<typeof this.getResourcesForDiagnosis>>>();
    for (const id of diagnosisIds) {
      result.set(id, await this.getResourcesForDiagnosis(id));
    }
    return result;
  }

  // ── Helpers ───────────────────────────────────────────────────────

  private async assertDiagnosisExists(diagnosisId: number) {
    const [row] = await this.db
      .select({ id: diagnoses.id })
      .from(diagnoses)
      .where(and(eq(diagnoses.id, diagnosisId), isNull(diagnoses.archivedAt)));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
  }

  private toSupportStudentDto(r: typeof supportStudents.$inferSelect): SupportStudentDto {
    return {
      id: r.id,
      nameAr: r.nameAr,
      url: r.url,
      fileName: r.fileName,
      fileType: r.fileType,
      adviserId: r.adviserId ?? null,
      isPublished: r.isPublished ?? true,
    };
  }

  private toSupportCounselorDto(r: typeof supportCounselors.$inferSelect): SupportCounselorDto {
    return {
      id: r.id,
      nameAr: r.nameAr,
      url: r.url,
      fileName: r.fileName,
      fileType: r.fileType,
      adviserId: r.adviserId ?? null,
      isPublished: r.isPublished ?? true,
    };
  }
}
