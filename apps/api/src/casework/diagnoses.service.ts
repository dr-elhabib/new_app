import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  type AdviserSupportCreateInput,
  type AdviserSupportDto,
  type AdviserSupportUpdateInput,
  AppError,
  type CreateDiagnosisInput,
  type DiagnosisSnapshot,
  type DiagnosisSupport,
  type DiagnosisView,
  type DirectionShedDto,
  ErrorCode,
  type MergedSupportItem,
  NotificationKind,
  type RequiredProcedureDto,
  type SupportCounselorDto,
  type SupportStudentDto,
  type UpdateDiagnosisInput,
} from '@oriachad/shared';
import { and, asc, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import { DiagnosisResourcesService } from '../admin/diagnosis-resources.service';
import type { OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  adviserSupports,
  analysisRules,
  auditLog,
  diagnoses,
} from '../db/schema/index';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class DiagnosesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly notifications: NotificationsService,
    @Inject(forwardRef(() => DiagnosisResourcesService))
    private readonly resourcesService: DiagnosisResourcesService,
  ) {}

  async listCatalogue(
    scope: OwnerScope,
    filters?: { q?: string; category?: string; sortBy?: string; sortOrder?: 'asc' | 'desc' },
  ): Promise<DiagnosisView[]> {
    const conditions = [isNull(diagnoses.archivedAt)];
    if (filters?.category) {
      conditions.push(eq(diagnoses.categoryAr, filters.category));
    }
    if (filters?.q) {
      const q = `%${filters.q}%`;
      conditions.push(
        or(
          ilike(diagnoses.titleAr, q),
          ilike(diagnoses.categoryAr, q),
          ilike(diagnoses.descriptionAr, q),
        )!,
      );
    }

    const sortOrderFn = filters?.sortOrder === 'desc' ? desc : asc;
    let orderClause = [asc(diagnoses.categoryAr), asc(diagnoses.titleAr)];
    if (filters?.sortBy === 'titleAr') {
      orderClause = [sortOrderFn(diagnoses.titleAr), asc(diagnoses.categoryAr)];
    } else if (filters?.sortBy === 'categoryAr' || filters?.sortBy === 'category') {
      orderClause = [sortOrderFn(diagnoses.categoryAr), asc(diagnoses.titleAr)];
    } else if (filters?.sortBy === 'version') {
      orderClause = [sortOrderFn(diagnoses.version), asc(diagnoses.titleAr)];
    } else if (filters?.sortBy === 'id') {
      orderClause = [sortOrderFn(diagnoses.id)];
    }

    const rows = await this.db
      .select()
      .from(diagnoses)
      .where(and(...conditions))
      .orderBy(...orderClause);

    // Fetch adviser's private supports
    const privates = await this.db
      .select()
      .from(adviserSupports)
      .where(
        and(
          eq(adviserSupports.adviserId, scope.adviserId),
          isNull(adviserSupports.archivedAt),
        ),
      )
      .orderBy(desc(adviserSupports.createdAt));

    const privatesByDiag = new Map<number | null, typeof privates>();
    for (const p of privates) {
      const key = p.diagnosisId;
      if (!privatesByDiag.has(key)) privatesByDiag.set(key, []);
      privatesByDiag.get(key)!.push(p);
    }

    const resourceMap = await this.resourcesService.getResourcesForDiagnoses(rows.map((r) => r.id));

    return rows.map((r) =>
      this.toMergedView(r, privatesByDiag.get(r.id) ?? [], resourceMap.get(r.id)),
    );
  }

  async getDiagnosis(scope: OwnerScope, id: number): Promise<DiagnosisView> {
    const [row] = await this.db
      .select()
      .from(diagnoses)
      .where(and(eq(diagnoses.id, id), isNull(diagnoses.archivedAt)));

    if (!row) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const privates = await this.db
      .select()
      .from(adviserSupports)
      .where(
        and(
          eq(adviserSupports.adviserId, scope.adviserId),
          eq(adviserSupports.diagnosisId, id),
          isNull(adviserSupports.archivedAt),
        ),
      )
      .orderBy(desc(adviserSupports.createdAt));

    const resources = await this.resourcesService.getResourcesForDiagnosis(id);

    return this.toMergedView(row, privates, resources);
  }

  async snapshot(diagnosisId: number): Promise<DiagnosisSnapshot> {
    const [row] = await this.db
      .select()
      .from(diagnoses)
      .where(and(eq(diagnoses.id, diagnosisId), isNull(diagnoses.archivedAt)));

    if (!row) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const resources = await this.resourcesService.getResourcesForDiagnosis(diagnosisId);

    return {
      id: row.id,
      version: row.version,
      titleAr: row.titleAr,
      categoryAr: row.categoryAr,
      supports: row.supports ?? [],
      ...resources,
      diagnosisIds: [row.id],
      items: [
        {
          id: row.id,
          titleAr: row.titleAr,
          categoryAr: row.categoryAr,
          supportStudents: resources.supportStudents,
          supportCounselors: resources.supportCounselors,
          requiredProcedures: resources.requiredProcedures,
          directionSheds: resources.directionSheds,
        },
      ],
    };
  }

  async snapshotMultiple(diagnosisIds: number[]): Promise<DiagnosisSnapshot | null> {
    if (!diagnosisIds || diagnosisIds.length === 0) return null;
    if (diagnosisIds.length === 1) return this.snapshot(diagnosisIds[0]!);

    const rows = await this.db
      .select()
      .from(diagnoses)
      .where(and(inArray(diagnoses.id, diagnosisIds), isNull(diagnoses.archivedAt)));

    if (rows.length === 0) return null;

    const first = rows[0]!;
    const allSupports: DiagnosisSupport[] = [];
    const supportStudents: SupportStudentDto[] = [];
    const supportCounselors: SupportCounselorDto[] = [];
    const requiredProcedures: RequiredProcedureDto[] = [];
    const directionSheds: DirectionShedDto[] = [];
    const items: Array<{
      id: number;
      titleAr: string;
      categoryAr: string;
      supportStudents: SupportStudentDto[];
      supportCounselors: SupportCounselorDto[];
      requiredProcedures: RequiredProcedureDto[];
      directionSheds: DirectionShedDto[];
    }> = [];

    for (const r of rows) {
      (r.supports ?? []).forEach((s) => {
        if (!allSupports.some((existing) => existing.key === s.key)) {
          allSupports.push(s);
        }
      });
      const resources = await this.resourcesService.getResourcesForDiagnosis(r.id);
      items.push({
        id: r.id,
        titleAr: r.titleAr,
        categoryAr: r.categoryAr,
        supportStudents: resources.supportStudents,
        supportCounselors: resources.supportCounselors,
        requiredProcedures: resources.requiredProcedures,
        directionSheds: resources.directionSheds,
      });
      resources.supportStudents.forEach((res) => {
        if (!supportStudents.some((e) => e.id === res.id)) supportStudents.push(res);
      });
      resources.supportCounselors.forEach((res) => {
        if (!supportCounselors.some((e) => e.id === res.id)) supportCounselors.push(res);
      });
      resources.requiredProcedures.forEach((res) => {
        if (!requiredProcedures.some((e) => e.id === res.id)) requiredProcedures.push(res);
      });
      resources.directionSheds.forEach((res) => {
        if (!directionSheds.some((e) => e.id === res.id)) directionSheds.push(res);
      });
    }

    return {
      id: first.id,
      version: first.version,
      titleAr: rows.map((r) => r.titleAr).join(' • '),
      categoryAr: first.categoryAr,
      supports: allSupports,
      supportStudents,
      supportCounselors,
      requiredProcedures,
      directionSheds,
      diagnosisIds: rows.map((r) => r.id),
      items,
    };
  }

  // Private supports
  async createSupport(
    scope: OwnerScope,
    input: AdviserSupportCreateInput,
  ): Promise<AdviserSupportDto> {
    const [created] = await this.db
      .insert(adviserSupports)
      .values({
        adviserId: scope.adviserId,
        diagnosisId: input.diagnosisId ?? null,
        titleAr: input.titleAr,
        bodyAr: input.bodyAr,
      })
      .returning();

    return this.toSupportDto(created!);
  }

  async updateSupport(
    scope: OwnerScope,
    id: number,
    input: AdviserSupportUpdateInput,
  ): Promise<AdviserSupportDto> {
    const [existing] = await this.db
      .select()
      .from(adviserSupports)
      .where(
        and(
          eq(adviserSupports.id, id),
          eq(adviserSupports.adviserId, scope.adviserId),
          isNull(adviserSupports.archivedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const [updated] = await this.db
      .update(adviserSupports)
      .set({
        titleAr: input.titleAr ?? existing.titleAr,
        bodyAr: input.bodyAr ?? existing.bodyAr,
        updatedAt: new Date(),
      })
      .where(eq(adviserSupports.id, id))
      .returning();

    return this.toSupportDto(updated!);
  }

  async archiveSupport(scope: OwnerScope, id: number): Promise<void> {
    const [existing] = await this.db
      .select({ id: adviserSupports.id })
      .from(adviserSupports)
      .where(
        and(
          eq(adviserSupports.id, id),
          eq(adviserSupports.adviserId, scope.adviserId),
          isNull(adviserSupports.archivedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    await this.db
      .update(adviserSupports)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(adviserSupports.id, id));
  }

  async suggestSupport(scope: OwnerScope, id: number): Promise<AdviserSupportDto> {
    const [existing] = await this.db
      .select()
      .from(adviserSupports)
      .where(
        and(
          eq(adviserSupports.id, id),
          eq(adviserSupports.adviserId, scope.adviserId),
          isNull(adviserSupports.archivedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const [updated] = await this.db
      .update(adviserSupports)
      .set({
        suggestedAt: new Date(),
        suggestionStatus: 'PENDING',
        updatedAt: new Date(),
      })
      .where(eq(adviserSupports.id, id))
      .returning();

    return this.toSupportDto(updated!);
  }

  // Admin catalogue CRUD & suggestions
  async adminList(filters?: {
    q?: string;
    category?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<DiagnosisView[]> {
    const conditions = [isNull(diagnoses.archivedAt)];
    if (filters?.category) {
      conditions.push(eq(diagnoses.categoryAr, filters.category));
    }
    if (filters?.q) {
      const q = `%${filters.q}%`;
      conditions.push(
        or(
          ilike(diagnoses.titleAr, q),
          ilike(diagnoses.categoryAr, q),
          ilike(diagnoses.descriptionAr, q),
        )!,
      );
    }

    const sortOrderFn = filters?.sortOrder === 'desc' ? desc : asc;
    let orderClause = [asc(diagnoses.categoryAr), asc(diagnoses.titleAr)];
    if (filters?.sortBy === 'titleAr') {
      orderClause = [sortOrderFn(diagnoses.titleAr), asc(diagnoses.categoryAr)];
    } else if (filters?.sortBy === 'categoryAr' || filters?.sortBy === 'category') {
      orderClause = [sortOrderFn(diagnoses.categoryAr), asc(diagnoses.titleAr)];
    } else if (filters?.sortBy === 'version') {
      orderClause = [sortOrderFn(diagnoses.version), asc(diagnoses.titleAr)];
    } else if (filters?.sortBy === 'id') {
      orderClause = [sortOrderFn(diagnoses.id)];
    }

    const rows = await this.db
      .select()
      .from(diagnoses)
      .where(and(...conditions))
      .orderBy(...orderClause);

    const resourceMap = await this.resourcesService.getResourcesForDiagnoses(rows.map((r) => r.id));

    return rows.map((r) => this.toMergedView(r, [], resourceMap.get(r.id)));
  }

  async adminGetById(id: number): Promise<DiagnosisView> {
    const [row] = await this.db
      .select()
      .from(diagnoses)
      .where(and(eq(diagnoses.id, id), isNull(diagnoses.archivedAt)));

    if (!row) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const resources = await this.resourcesService.getResourcesForDiagnosis(id);

    return this.toMergedView(row, [], resources);
  }

  async adminCreate(input: CreateDiagnosisInput, actorUserId?: number): Promise<DiagnosisView> {
    const [created] = await this.db
      .insert(diagnoses)
      .values({
        categoryAr: input.categoryAr,
        titleAr: input.titleAr,
        descriptionAr: input.descriptionAr ?? null,
        supports: input.supports ?? [],
        legalProcedures: input.legalProcedures ?? [],
        directions: input.directions ?? [],
        version: 1,
      })
      .returning();

    await this.db.insert(auditLog).values({
      actorUserId: actorUserId ?? null,
      action: 'DIAGNOSIS_CREATED',
      targetType: 'DIAGNOSIS',
      targetId: String(created!.id),
    });

    const resources = await this.resourcesService.getResourcesForDiagnosis(created!.id);

    return this.toMergedView(created!, [], resources);
  }

  async adminUpdate(
    id: number,
    input: UpdateDiagnosisInput,
    actorUserId?: number,
  ): Promise<DiagnosisView> {
    const [existing] = await this.db
      .select()
      .from(diagnoses)
      .where(and(eq(diagnoses.id, id), isNull(diagnoses.archivedAt)));

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const newVersion = existing.version + 1;

    const [updated] = await this.db
      .update(diagnoses)
      .set({
        categoryAr: input.categoryAr ?? existing.categoryAr,
        titleAr: input.titleAr ?? existing.titleAr,
        descriptionAr:
          input.descriptionAr !== undefined ? input.descriptionAr : existing.descriptionAr,
        supports: input.supports ?? existing.supports,
        legalProcedures: input.legalProcedures ?? existing.legalProcedures,
        directions: input.directions ?? existing.directions,
        version: newVersion,
        updatedAt: new Date(),
      })
      .where(eq(diagnoses.id, id))
      .returning();

    await this.db.insert(auditLog).values({
      actorUserId: actorUserId ?? null,
      action: 'DIAGNOSIS_UPDATED',
      targetType: 'DIAGNOSIS',
      targetId: String(id),
      meta: JSON.stringify({ version: newVersion }),
    });

    const resources = await this.resourcesService.getResourcesForDiagnosis(id);

    return this.toMergedView(updated!, [], resources);
  }

  async adminArchive(id: number, actorUserId?: number): Promise<void> {
    const [existing] = await this.db
      .select({ id: diagnoses.id })
      .from(diagnoses)
      .where(and(eq(diagnoses.id, id), isNull(diagnoses.archivedAt)));

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    // A diagnosis that analysis rules lead to cannot disappear from under them (2.26).
    const usedBy = await this.db
      .select({ id: analysisRules.id, analysis: analysisRules.analysis })
      .from(analysisRules)
      .where(and(eq(analysisRules.diagnosisId, id), isNull(analysisRules.archivedAt)));
    if (usedBy.length > 0) {
      throw new AppError(ErrorCode.DIAGNOSIS_IN_USE, { details: { rules: usedBy } });
    }

    await this.db
      .update(diagnoses)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(diagnoses.id, id));

    await this.db.insert(auditLog).values({
      actorUserId: actorUserId ?? null,
      action: 'DIAGNOSIS_ARCHIVED',
      targetType: 'DIAGNOSIS',
      targetId: String(id),
    });
  }

  async adminListSuggestions(): Promise<AdviserSupportDto[]> {
    const rows = await this.db
      .select()
      .from(adviserSupports)
      .where(
        and(
          eq(adviserSupports.suggestionStatus, 'PENDING'),
          isNull(adviserSupports.archivedAt),
        ),
      )
      .orderBy(desc(adviserSupports.suggestedAt));

    return rows.map((r) => this.toSupportDto(r));
  }

  async adminAcceptSuggestion(
    id: number,
    targetDiagnosisId?: number,
    actorUserId?: number,
  ): Promise<void> {
    const [sup] = await this.db
      .select()
      .from(adviserSupports)
      .where(
        and(
          eq(adviserSupports.id, id),
          eq(adviserSupports.suggestionStatus, 'PENDING'),
          isNull(adviserSupports.archivedAt),
        ),
      );

    if (!sup) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const diagId = targetDiagnosisId ?? sup.diagnosisId;
    if (!diagId) {
      throw new AppError(ErrorCode.VALIDATION);
    }

    const [diag] = await this.db
      .select()
      .from(diagnoses)
      .where(and(eq(diagnoses.id, diagId), isNull(diagnoses.archivedAt)));

    if (!diag) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const newSupport: DiagnosisSupport = {
      key: randomUUID(),
      titleAr: sup.titleAr,
      bodyAr: sup.bodyAr,
    };
    const updatedSupports = [...(diag.supports ?? []), newSupport];

    await this.db.transaction(async (tx) => {
      await tx
        .update(diagnoses)
        .set({
          supports: updatedSupports,
          version: diag.version + 1,
          updatedAt: new Date(),
        })
        .where(eq(diagnoses.id, diagId));

      await tx
        .update(adviserSupports)
        .set({
          suggestionStatus: 'ACCEPTED',
          updatedAt: new Date(),
        })
        .where(eq(adviserSupports.id, id));

      await tx.insert(auditLog).values({
        actorUserId: actorUserId ?? null,
        action: 'DIAGNOSIS_SUPPORT_ACCEPTED',
        targetType: 'DIAGNOSIS_SUPPORT',
        targetId: String(id),
      });

      await this.notifications.notify(
        sup.adviserId,
        NotificationKind.SUPPORT_ACCEPTED,
        {
          supportId: sup.id,
          diagnosisId: diagId,
          titleAr: sup.titleAr,
        },
        tx as Database,
      );
    });
  }

  async adminDeclineSuggestion(id: number, actorUserId?: number): Promise<void> {
    const [sup] = await this.db
      .select()
      .from(adviserSupports)
      .where(
        and(
          eq(adviserSupports.id, id),
          eq(adviserSupports.suggestionStatus, 'PENDING'),
          isNull(adviserSupports.archivedAt),
        ),
      );

    if (!sup) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    await this.db.transaction(async (tx) => {
      await tx
        .update(adviserSupports)
        .set({
          suggestionStatus: 'DECLINED',
          updatedAt: new Date(),
        })
        .where(eq(adviserSupports.id, id));

      await tx.insert(auditLog).values({
        actorUserId: actorUserId ?? null,
        action: 'DIAGNOSIS_SUPPORT_DECLINED',
        targetType: 'DIAGNOSIS_SUPPORT',
        targetId: String(id),
      });

      await this.notifications.notify(
        sup.adviserId,
        NotificationKind.SUPPORT_DECLINED,
        {
          supportId: sup.id,
          titleAr: sup.titleAr,
        },
        tx as Database,
      );
    });
  }

  private toMergedView(
    diag: typeof diagnoses.$inferSelect,
    privates: Array<typeof adviserSupports.$inferSelect>,
    resources?: {
      supportStudents: SupportStudentDto[];
      supportCounselors: SupportCounselorDto[];
      requiredProcedures: RequiredProcedureDto[];
      directionSheds: DirectionShedDto[];
    },
  ): DiagnosisView {
    const officialSupports: MergedSupportItem[] = (diag.supports ?? []).map((s) => ({
      key: s.key,
      titleAr: s.titleAr,
      bodyAr: s.bodyAr,
      origin: 'OFFICIAL',
    }));

    const mineSupports: MergedSupportItem[] = privates.map((p) => ({
      id: p.id,
      key: `mine-${p.id}`,
      titleAr: p.titleAr,
      bodyAr: p.bodyAr,
      origin: 'MINE',
      suggestionStatus: p.suggestionStatus,
    }));

    return {
      id: diag.id,
      categoryAr: diag.categoryAr,
      titleAr: diag.titleAr,
      descriptionAr: diag.descriptionAr,
      version: diag.version,
      supports: [...officialSupports, ...mineSupports],
      legalProcedures: diag.legalProcedures ?? [],
      directions: diag.directions ?? [],
      supportStudents: resources?.supportStudents ?? [],
      supportCounselors: resources?.supportCounselors ?? [],
      requiredProcedures: resources?.requiredProcedures ?? [],
      directionSheds: resources?.directionSheds ?? [],
    };
  }

  private toSupportDto(sup: typeof adviserSupports.$inferSelect): AdviserSupportDto {
    return {
      id: sup.id,
      adviserId: sup.adviserId,
      diagnosisId: sup.diagnosisId,
      titleAr: sup.titleAr,
      bodyAr: sup.bodyAr,
      suggestedAt: sup.suggestedAt ? sup.suggestedAt.toISOString() : null,
      suggestionStatus: sup.suggestionStatus,
      createdAt: sup.createdAt.toISOString(),
    };
  }
}
